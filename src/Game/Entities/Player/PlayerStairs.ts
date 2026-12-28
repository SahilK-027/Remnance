import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { RayHit } from '../../../Types/physics';
import Physics from '../../Core/Physics/Physics';

export default class PlayerStairs {
  private static readonly DOWN = new THREE.Vector3(0, -1, 0);
  private static readonly RESTING = 0.003; // a lift this small is dropped once she stands

  private readonly physics: Physics;
  private readonly origin: THREE.Vector3;
  private readonly hit: RayHit;
  private lift: number; // how far the drawn body is moved, so stairs read as a slope
  private previousLift: number;
  private weight: number; // 0 standing, 1 walking
  private shownY: number; // world height of her drawn feet
  private shownSpeed: number; // upward

  public isIndoors: boolean; // in a shrine hall every floor is a step, outdoors only spring pads and small stones

  public constructor(physics: Physics) {
    this.physics = physics;
    this.origin = new THREE.Vector3();
    this.hit = Physics.createRayHit();
    this.lift = 0;
    this.previousLift = 0;
    this.weight = 0;
    this.shownY = 0;
    this.shownSpeed = 0;
    this.isIndoors = false;
  }

  public isBeside(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
  ): boolean {
    if (this.isIndoors) return true;
    return [0, PLAYER.stairs.near, PLAYER.stairs.far].some(
      (away) => this.rise(body, directionX * away, directionZ * away) !== null,
    );
  }

  public shownLift(alpha: number): number {
    return THREE.MathUtils.lerp(this.previousLift, this.lift, alpha);
  }

  public settle(): void {
    this.lift = 0;
    this.previousLift = 0;
    this.weight = 0;
  }

  public smooth(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
    isWalking: boolean,
    isOnStairs: boolean,
    fixedDelta: number,
  ): void {
    this.previousLift = this.lift;
    const step = fixedDelta / PLAYER.stairs.blendTime;
    this.weight = THREE.MathUtils.clamp(
      this.weight + (isWalking ? step : -step),
      0,
      1,
    );
    const feetY = body.translation().y - PLAYER.height / 2;
    if (this.weight === 0 && Math.abs(this.lift) < PlayerStairs.RESTING) {
      this.lift = 0;
      this.shownY = feetY;
      this.shownSpeed = 0;
      return;
    }
    if (isOnStairs) {
      const slope = this.slopeLift(body, directionX, directionZ);
      this.follow(feetY + this.weight * slope, fixedDelta);
      this.lift = this.shownY - feetY;
      return;
    }
    this.lift *= Math.exp(-PLAYER.stairs.followRate * fixedDelta);
    const shownY = feetY + this.lift;
    this.shownSpeed = (shownY - this.shownY) / fixedDelta;
    this.shownY = shownY;
  }

  public walk(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
    speed: number,
    verticalSpeed: number,
  ): number {
    if (speed <= 0) return verticalSpeed;
    const { minRise, near, far, maxLiftSpeed } = PLAYER.stairs;
    const nearRise = this.rise(body, directionX * near, directionZ * near);
    const farRise = this.rise(body, directionX * far, directionZ * far);
    const climb = Math.max(nearRise ?? 0, farRise ?? 0);
    if (climb > minRise) {
      const lift = (climb * speed) / (far - PLAYER.radius);
      return Math.max(verticalSpeed, Math.min(lift, maxLiftSpeed));
    }
    if (this.isCaught(body, speed))
      return Math.max(verticalSpeed, PLAYER.stairs.freeSpeed);
    if (nearRise === null || farRise === null) return verticalSpeed;
    if (Math.max(nearRise, farRise) > -minRise) return verticalSpeed;
    const slope = Math.min(nearRise / near, farRise / far);
    return Math.min(verticalSpeed, slope * speed);
  }

  public stand(body: RAPIER.RigidBody, verticalSpeed: number): number {
    const { holdWithin } = PLAYER.stairs;
    const below = this.rise(body, 0, 0);
    if (below === null || below < -holdWithin) return verticalSpeed;
    return Math.max(verticalSpeed, 0);
  }

  private follow(height: number, fixedDelta: number): void {
    const keep = Math.exp(-PLAYER.stairs.followRate * fixedDelta);
    this.shownY += this.shownSpeed * fixedDelta;
    const miss = height - this.shownY;
    this.shownY += miss * (1 - keep * keep);
    this.shownSpeed += (miss * (1 - keep) ** 2) / fixedDelta;
  }

  private slopeLift(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
  ): number {
    const under = this.rise(body, 0, 0, 0, true) ?? 0;
    const ahead = this.sumAlong(body, directionX, directionZ, under);
    const behind = this.sumAlong(body, -directionX, -directionZ, under);
    return (under + ahead + behind) / (PLAYER.stairs.samples * 2 + 1);
  }

  private sumAlong(
    body: RAPIER.RigidBody,
    directionX: number,
    directionZ: number,
    start: number,
  ): number {
    const { samples, reach } = PLAYER.stairs;
    let floor = start;
    let sum = 0;
    for (let i = 1; i <= samples; i++) {
      const away = (reach * i) / samples;
      floor =
        this.rise(body, directionX * away, directionZ * away, floor, true) ??
        floor;
      sum += floor;
    }
    return sum;
  }

  private isCaught(body: RAPIER.RigidBody, speed: number): boolean {
    const { caughtShare, caughtWithin } = PLAYER.stairs;
    const { x, z } = body.linvel();
    if (Math.hypot(x, z) > speed * caughtShare) return false;
    const below = this.rise(body, 0, 0);
    return below !== null && below > -caughtWithin;
  }

  private rise(
    body: RAPIER.RigidBody,
    offsetX: number,
    offsetZ: number,
    from = 0, // height over her feet the look starts at
    isAnyFloor = this.isIndoors,
  ): number | null {
    const { drop, height, minFloorNormal } = PLAYER.stairs;
    const { x, y, z } = body.translation();
    const feetY = y - PLAYER.height / 2;
    this.origin.set(x + offsetX, feetY + from + height, z + offsetZ);
    const { colliderHandle, hit, normal, point } = this.physics.castRay(
      this.origin,
      PlayerStairs.DOWN,
      height + drop,
      this.hit,
    );
    if (!hit || normal.y <= minFloorNormal) return null;
    const climb = point.y - feetY;
    if (isAnyFloor) return climb;
    const highest = this.physics.stepUps.get(colliderHandle ?? -1);
    return highest !== undefined && climb <= highest ? climb : null;
  }
}
