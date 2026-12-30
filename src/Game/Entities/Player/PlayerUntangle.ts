import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type Physics from '../../Core/Physics/Physics';

export default class PlayerUntangle {
  private readonly physics: Physics;
  private readonly trail: THREE.Vector3[]; // body centres she walked freely through, oldest first
  private readonly centre: THREE.Vector3;
  private readonly rest: THREE.Vector3; // where she last came to a stop
  private restAngle: number; // way she pushed first since then
  private pushTime: number;
  private turnedTime: number; // pushing well away from restAngle
  private isSlippery: boolean; // friction is what holds her between two boards
  private readonly freedFrom: THREE.Vector3;

  public constructor(physics: Physics) {
    this.physics = physics;
    this.trail = [];
    this.centre = new THREE.Vector3();
    this.rest = new THREE.Vector3();
    this.restAngle = 0;
    this.pushTime = 0;
    this.turnedTime = 0;
    this.isSlippery = false;
    this.freedFrom = new THREE.Vector3();
  }

  public clear(): void {
    this.trail.length = 0;
    this.pushTime = 0;
    this.turnedTime = 0;
  }

  public update(
    body: RAPIER.RigidBody,
    moveAngle: number,
    isPushing: boolean,
    isGrounded: boolean,
    fixedDelta: number,
  ): void {
    const { still, turn, slipTime, slipReach, holdTime } = PLAYER.untangle;
    const { x, y, z } = body.translation();
    this.centre.set(x, y, z);
    if (!isPushing || this.centre.distanceTo(this.freedFrom) > slipReach)
      this.setSlippery(body, false);
    if (this.centre.distanceTo(this.rest) > still) {
      this.rest.copy(this.centre);
      this.pushTime = 0;
      this.turnedTime = 0;
      if (isGrounded) this.record();
      return;
    }
    if (!isPushing) return;
    if (this.pushTime === 0) this.restAngle = moveAngle;
    const away = Math.abs(
      THREE.MathUtils.euclideanModulo(
        moveAngle - this.restAngle + Math.PI,
        Math.PI * 2,
      ) - Math.PI,
    );
    if (away > turn) this.turnedTime += fixedDelta;
    else this.pushTime += fixedDelta;
    if (
      !this.isSlippery &&
      this.pushTime + this.turnedTime >= slipTime &&
      this.isTouchingBoards(body)
    ) {
      this.freedFrom.copy(this.centre);
      this.setSlippery(body, true);
    }
    if (this.pushTime >= holdTime && this.turnedTime >= holdTime)
      this.release(body);
  }

  private isTouchingBoards(body: RAPIER.RigidBody): boolean {
    let isTouching = false;
    this.physics.world?.contactPairsWith(body.collider(0), (other) => {
      isTouching ||= this.physics.stepUps.has(other.handle);
    });
    return isTouching;
  }

  private setSlippery(body: RAPIER.RigidBody, isSlippery: boolean): void {
    if (this.isSlippery === isSlippery) return;
    this.isSlippery = isSlippery;
    const { Average, Min } = RAPIER.CoefficientCombineRule;
    const collider = body.collider(0);
    collider.setFriction(isSlippery ? 0 : PLAYER.friction);
    collider.setFrictionCombineRule(isSlippery ? Min : Average);
  }

  private record(): void {
    const { gap, spots } = PLAYER.untangle;
    const last = this.trail.at(-1);
    if (last && last.distanceTo(this.centre) < gap) return;
    this.trail.push(this.centre.clone());
    if (this.trail.length > spots) this.trail.shift();
  }

  private release(body: RAPIER.RigidBody): void {
    const { minBack, maxBack } = PLAYER.untangle;
    this.pushTime = 0;
    this.turnedTime = 0;
    let spot = this.trail.pop();
    while (spot && spot.distanceTo(this.centre) < minBack)
      spot = this.trail.pop();
    if (!spot || spot.distanceTo(this.centre) > maxBack) return;
    body.setTranslation(spot, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.rest.copy(spot);
  }
}
