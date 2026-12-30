import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type { RayHit } from '../../../Types/physics';

export default class PlayerSwim {
  private readonly velocity: { x: number; y: number; z: number };
  private switchTimer: number;
  private plungeSpeed: number;

  public isSwimming: boolean;

  public constructor() {
    this.velocity = { x: 0, y: 0, z: 0 };
    this.switchTimer = 0;
    this.plungeSpeed = 0;
    this.isSwimming = false;
  }

  public static restFeetY(): number {
    return WATER.level - PLAYER.swim.floatDepth;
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
      if (wantSwim || this.switchTimer >= swim.leaveDelay) {
        this.isSwimming = wantSwim;
        this.plungeSpeed = wantSwim ? this.entrySpeed(body) : 0;
        this.switchTimer = 0;
      }
    } else {
      this.switchTimer = 0;
    }

    if (this.isSwimming) this.float(body, feetY, fixedDelta);
  }

  private entrySpeed(body: RAPIER.RigidBody): number {
    const { from, max } = PLAYER.swim.plunge;
    return THREE.MathUtils.clamp(-body.linvel().y - from, 0, max);
  }

  private float(
    body: RAPIER.RigidBody,
    feetY: number,
    fixedDelta: number,
  ): void {
    const { floatRate, maxRiseSpeed, maxSettleSpeed, plunge } = PLAYER.swim;
    const current = body.linvel();
    const settle = THREE.MathUtils.clamp(
      (PlayerSwim.restFeetY() - feetY) * floatRate,
      -maxSettleSpeed,
      maxRiseSpeed,
    );
    const hasStopped = current.y >= 0;
    this.plungeSpeed = hasStopped
      ? 0
      : this.plungeSpeed * Math.exp(-plunge.drag * fixedDelta);
    const speed = Math.max(
      settle - this.plungeSpeed,
      Math.min(current.y, settle),
    );

    this.velocity.x = current.x;
    this.velocity.y = speed - PHYSICS.gravity * fixedDelta;
    this.velocity.z = current.z;
    body.setLinvel(this.velocity, true);
  }
}
