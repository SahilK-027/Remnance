import * as THREE from 'three';
import { CAMERA } from '../../Config/camera';
import { houseAt } from '../World/Villages/houseAt';
import type Physics from './Physics/Physics';

/** Keeps the orbit camera steady and close inside the village houses. */
export default class RoomView {
  private static readonly CORNERS = [
    [0, 0],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const; // rays side by side, so the view never cuts into a wall
  private static readonly SETTLED = 0.01;

  private readonly spherical: THREE.Spherical;
  private readonly heading: THREE.Vector3;
  private readonly right: THREE.Vector3;
  private readonly up: THREE.Vector3;
  private readonly origin: THREE.Vector3;
  private readonly side: THREE.Vector3;
  private reach: number; // from her, eased
  private lift: number; // polar angle taken off to look over her in a tight spot, eased
  private isActive: boolean;

  public constructor() {
    this.spherical = new THREE.Spherical();
    this.heading = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.origin = new THREE.Vector3();
    this.side = new THREE.Vector3();
    this.reach = Infinity;
    this.lift = 0;
    this.isActive = false;
  }

  public snap(): void {
    this.isActive = false;
  }

  public place(
    delta: number,
    target: THREE.Vector3,
    position: THREE.Vector3,
    physics: Physics,
  ): boolean {
    const { distance, easeIn, easeOut, liftEase, near } = CAMERA.room;
    const { heading, spherical } = this;
    const isIndoors = houseAt(target.x, target.z) !== null;
    if (!isIndoors && !this.isActive) return false;
    spherical.setFromVector3(heading.subVectors(position, target));
    const { radius } = spherical;
    if (radius <= CAMERA.blockMargin) return false;

    const polar = spherical.phi;
    const isStarting = !this.isActive;
    this.isActive = true;
    const goalLift = isIndoors ? this.findLift(target, polar, physics) : 0;
    if (isStarting) this.lift = 0;
    this.lift += (goalLift - this.lift) * (1 - Math.exp(-liftEase * delta));
    spherical.phi = Math.max(CAMERA.minPolar, polar - this.lift);

    const wanted = isIndoors ? Math.min(radius, distance) : radius;
    const free = this.freeAt(target, spherical.phi, 0, wanted, physics);
    const around = this.freeAround(target, wanted, physics);
    const goal = Math.min(free, Math.max(near, around));
    if (isStarting) this.reach = radius;
    const ease = goal < this.reach ? easeIn : easeOut;
    this.reach += (goal - this.reach) * (1 - Math.exp(-ease * delta));
    this.reach = Math.min(this.reach, free);
    if (
      !isIndoors &&
      free - this.reach < RoomView.SETTLED &&
      this.lift < RoomView.SETTLED
    )
      this.isActive = false;
    spherical.radius = this.reach;
    position.setFromSpherical(spherical).add(target);
    return true;
  }

  private findLift(
    target: THREE.Vector3,
    polar: number,
    physics: Physics,
  ): number {
    const { distance, enough, lifts } = CAMERA.room;
    let best = 0;
    let most = 0;
    for (const lift of lifts) {
      const phi = Math.max(CAMERA.minPolar, polar - lift);
      const free = this.freeAt(target, phi, 0, distance, physics);
      if (free >= enough) return lift;
      if (free <= most) continue;
      most = free;
      best = lift;
    }
    return best;
  }

  private freeAround(
    target: THREE.Vector3,
    wanted: number,
    physics: Physics,
  ): number {
    const { turns, slack } = CAMERA.room;
    const { phi } = this.spherical;
    let nearest = wanted;
    for (const turn of turns)
      for (const side of [turn, -turn])
        nearest = Math.min(
          nearest,
          this.freeAt(target, phi, side, wanted, physics) + turn * slack,
        );
    return nearest;
  }

  private isFree(
    target: THREE.Vector3,
    away: THREE.Vector3,
    physics: Physics,
  ): boolean {
    const length = away.length();
    this.side.copy(away).divideScalar(length);
    return physics.castCameraBlock(target, this.side, length) >= length;
  }

  private freeAt(
    target: THREE.Vector3,
    phi: number,
    turn: number,
    wanted: number,
    physics: Physics,
  ): number {
    const { heading, origin, right, up } = this;
    const { halfWidth, margin } = CAMERA.room;
    heading.setFromSphericalCoords(1, phi, this.spherical.theta + turn);
    right.crossVectors(THREE.Object3D.DEFAULT_UP, heading).normalize();
    up.crossVectors(heading, right);
    const look = wanted + margin;
    let free = look;
    for (const [aside, above] of RoomView.CORNERS) {
      if (turn !== 0 && aside !== 0) break;
      origin.set(0, 0, 0);
      origin
        .addScaledVector(right, aside * halfWidth)
        .addScaledVector(up, above * halfWidth);
      if (aside !== 0 && !this.isFree(target, origin, physics)) continue;
      origin.add(target);
      free = Math.min(free, physics.castCameraBlock(origin, heading, look));
    }
    return Math.max(0, free - margin);
  }
}
