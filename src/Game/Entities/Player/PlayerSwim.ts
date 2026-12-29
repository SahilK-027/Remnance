import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import { WATER } from '../../../Config/water';
import type { RayHit } from '../../../Types/physics';

export default class PlayerSwim {
  private readonly velocity: { x: number; y: number; z: number };
  private switchTimer: number;

  public isSwimming: boolean;

  public constructor() {
    this.velocity = { x: 0, y: 0, z: 0 };
    this.switchTimer = 0;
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
    const { floatRate, maxRiseSpeed, maxSettleSpeed } = PLAYER.swim;
    const current = body.linvel();
    const speed = THREE.MathUtils.clamp(
      (PlayerSwim.restFeetY() - feetY) * floatRate,
      -maxSettleSpeed,
      maxRiseSpeed,
    );

    this.velocity.x = current.x;
    this.velocity.y = speed - PHYSICS.gravity * fixedDelta;
    this.velocity.z = current.z;
    body.setLinvel(this.velocity, true);
  }
}
