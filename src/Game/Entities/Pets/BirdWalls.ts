import * as THREE from 'three';
import type Physics from '../../Core/Physics/Physics';
import { houseAt } from '../../World/Villages/houseAt';

export default class BirdWalls {
  private static readonly RADIUS = 0.3; // of the ball that stands for a bird
  private static readonly SKIN = 0.02;
  private static readonly SLIDES = 3;
  private static readonly ROOF = 14; // above a bird in a house, higher is the sky
  private static readonly HOUSE_STEP = 0.4;
  private static readonly LOOK = 5; // ahead a way round is sought
  private static readonly CLEAR = 2; // free distance that makes a way good enough
  private static readonly WAYS = [
    [0.45, 0],
    [0, 0.6],
    [0.9, 0.2],
    [0.45, 0.9],
    [1.35, 0.2],
    [0, 1.3],
    [1.8, 0.4],
    [2.4, 0.4],
  ] as const; // turn and climb tried round a wall

  private readonly physics: Physics;
  private readonly move: THREE.Vector3;
  private readonly heading: THREE.Vector3;
  private readonly normal: THREE.Vector3;
  private readonly probe: THREE.Vector3;
  private readonly best: THREE.Vector3;
  private readonly at: THREE.Vector3;
  private side: number; // 1 or -1, the way last taken round a wall

  public constructor(physics: Physics) {
    this.physics = physics;
    this.move = new THREE.Vector3();
    this.heading = new THREE.Vector3();
    this.normal = new THREE.Vector3();
    this.probe = new THREE.Vector3();
    this.best = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.side = 1;
  }

  public slide(
    from: THREE.Vector3,
    position: THREE.Vector3,
    velocity: THREE.Vector3,
  ): void {
    const { at, heading, move, normal } = this;
    const { RADIUS, SKIN, SLIDES } = BirdWalls;
    move.copy(position).sub(from);
    at.copy(from);
    for (let i = 0; i < SLIDES; i++) {
      const length = move.length();
      if (length < 1e-5) break;
      heading.copy(move).divideScalar(length);
      const free = this.physics.sweepBall(at, heading, length, RADIUS, normal);
      if (free >= length) {
        at.add(move);
        break;
      }
      const step = Math.max(0, free - SKIN);
      at.addScaledVector(heading, step);
      move.multiplyScalar(1 - step / length);
      move.addScaledVector(normal, -Math.min(0, move.dot(normal)));
      velocity.addScaledVector(normal, -Math.min(0, velocity.dot(normal)));
    }
    if (this.isInHouse(at) && !this.isInHouse(from))
      this.stayOut(from, at, velocity);
    position.copy(at);
  }

  public reach(origin: THREE.Vector3, target: THREE.Vector3): void {
    const { heading } = this;
    heading.copy(target).sub(origin);
    const length = heading.length();
    if (length < 1e-4) return;
    heading.divideScalar(length);
    const free = this.free(origin, heading, length);
    if (free < length) target.copy(origin).addScaledVector(heading, free);
  }

  public goAround(from: THREE.Vector3, target: THREE.Vector3): void {
    const { best, heading } = this;
    const { CLEAR, LOOK, WAYS } = BirdWalls;
    heading.copy(target).sub(from);
    const length = heading.length();
    if (length < BirdWalls.RADIUS) return;
    heading.divideScalar(length);
    const look = Math.min(length, LOOK);
    if (this.free(from, heading, look) >= look) return;
    const yaw = Math.atan2(heading.x, heading.z);
    const enough = Math.max(1, Math.min(length, CLEAR));
    let furthest = 0;
    for (const [turn, climb] of WAYS)
      for (const side of [this.side, -this.side]) {
        const level = Math.cos(climb);
        heading.set(
          Math.sin(yaw + turn * side) * level,
          Math.sin(climb),
          Math.cos(yaw + turn * side) * level,
        );
        const free = this.free(from, heading, LOOK);
        if (free > furthest) {
          furthest = free;
          best.copy(heading);
          if (turn > 0) this.side = side;
        }
        if (free < enough) continue;
        target.copy(from).addScaledVector(heading, free);
        return;
      }
    if (furthest > 0) target.copy(from).addScaledVector(best, furthest);
  }

  private free(
    from: THREE.Vector3,
    heading: THREE.Vector3,
    length: number,
  ): number {
    const free = this.physics.sweepBall(
      from,
      heading,
      length,
      BirdWalls.RADIUS,
      this.normal,
    );
    const { probe } = this;
    for (let run = 0; run < free; run += BirdWalls.HOUSE_STEP) {
      probe.copy(from).addScaledVector(heading, run);
      if (this.isInHouse(probe)) return Math.max(0, run - BirdWalls.HOUSE_STEP);
    }
    return free < length ? Math.max(0, free - BirdWalls.SKIN) : free;
  }

  private stayOut(
    from: THREE.Vector3,
    at: THREE.Vector3,
    velocity: THREE.Vector3,
  ): void {
    const { x, z } = at;
    at.z = from.z;
    if (!this.isInHouse(at)) {
      velocity.z = 0;
      return;
    }
    at.set(from.x, at.y, z);
    if (!this.isInHouse(at)) {
      velocity.x = 0;
      return;
    }
    at.set(from.x, at.y, from.z);
    velocity.x = Math.sign(from.x - x) * Math.abs(velocity.x);
    velocity.z = Math.sign(from.z - z) * Math.abs(velocity.z);
  }

  private isInHouse(spot: THREE.Vector3): boolean {
    return (
      houseAt(spot.x, spot.z) !== null &&
      this.physics.isUnderRoof(spot, BirdWalls.ROOF)
    );
  }
}
