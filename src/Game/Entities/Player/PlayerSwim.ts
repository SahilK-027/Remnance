import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type { RayHit } from '../../../Types/physics';

export default class PlayerSwim {
  private readonly velocity: { x: number; y: number; z: number };
  private switchTimer: number; // s

  public isSwimming: boolean;

  public constructor() {
    this.velocity = { x: 0, y: 0, z: 0 };
    this.switchTimer = 0;
    this.isSwimming = false;
  }

  public update(
    body: RAPIER.RigidBody,
    groundHit: RayHit,
    fixedDelta: number,
  ): void {
    const { swim } = PLAYER;
    const feetY = body.translation().y - PLAYER.height / 2;
    const chestY = feetY + swim.chestOffset;
    const deepWater =
      !groundHit.hit || WATER.level - groundHit.point.y >= swim.minDepth;
    const surface =
      WATER.level + (this.isSwimming ? swim.hysteresis : -swim.hysteresis);
    const wantSwim = chestY <= surface && deepWater;

    if (wantSwim !== this.isSwimming) {
      this.switchTimer += fixedDelta;
      if (this.switchTimer >= swim.switchDelay) {
        this.isSwimming = wantSwim;
        this.switchTimer = 0;
      }
    } else {
      this.switchTimer = 0;
    }

    if (this.isSwimming) this.float(body, feetY, fixedDelta);
  }

  private float(
    body: RAPIER.RigidBody,
    feetY: number,
    fixedDelta: number,
  ): void {
    const { swim } = PLAYER;
    const current = body.linvel();
    const heightError = WATER.level - swim.buoyancyTargetDepth - feetY;
    const force = THREE.MathUtils.clamp(
      heightError * swim.buoyancyStrength - current.y * swim.buoyancyDamping,
      swim.buoyancyForceMin,
      swim.buoyancyForceMax,
    );

    this.velocity.x = current.x;
    this.velocity.y = current.y + force * fixedDelta;
    this.velocity.z = current.z;
    body.setLinvel(this.velocity, true);
  }
}
