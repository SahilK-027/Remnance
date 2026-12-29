import * as THREE from 'three';
import { SCARE } from '../../../Config/scare';
import type { BodySize } from '../../../Types/animals';
import type { ArrowKind, ArrowPath } from '../../../Types/archery';
import type { FireDanger } from '../../../Types/fire';
import { shortestAngle } from '../../Utils/angle';
import type WildFire from '../../World/Fire/WildFire';

export default class DangerSense {
  private static readonly RUN = 6;
  private static readonly BLOCKED_ARC = 1.2; // either side of the flames
  private static readonly ARROW_HEIGHT = 4; // an arrow higher up, in a tree or on a cliff, goes unnoticed

  private readonly fire: WildFire;
  private readonly danger: FireDanger;
  private readonly onFright: () => void;
  private readonly arrow: THREE.Vector3;
  private readonly passing: THREE.Vector3;
  private arrowSafe: number; // how far from the last arrow it runs
  private arrowLeft: number; // time the last arrow still scares for
  private fleeing: boolean;
  private room: number;
  private quietFor: number; // time since the last cry

  public constructor(fire: WildFire, onFright: () => void) {
    this.fire = fire;
    this.onFright = onFright;
    this.danger = { distance: Infinity, awayX: 0, awayZ: 0 };
    this.arrow = new THREE.Vector3();
    this.passing = new THREE.Vector3();
    this.arrowSafe = 0;
    this.arrowLeft = 0;
    this.fleeing = false;
    this.room = 0;
    this.quietFor = Infinity;
  }

  public get isFleeing(): boolean {
    return this.fleeing;
  }

  public get isStartled(): boolean {
    return this.arrowLeft > 0;
  }

  public get awayYaw(): number {
    return Math.atan2(this.danger.awayX, this.danger.awayZ);
  }

  public get distanceLeft(): number {
    return this.room;
  }

  public blocks(yaw: number): boolean {
    if (this.danger.distance > SCARE.pets.wary) return false;
    const toFire = this.awayYaw + Math.PI;
    return Math.abs(shortestAngle(yaw, toFire)) < DangerSense.BLOCKED_ARC;
  }

  public refuge({ x, z }: THREE.Vector3Like): { x: number; z: number } {
    const yaw = this.awayYaw;
    return {
      x: x + Math.sin(yaw) * DangerSense.RUN,
      z: z + Math.cos(yaw) * DangerSense.RUN,
    };
  }

  public startle(
    point: THREE.Vector3,
    feet: THREE.Vector3Like,
    kind: ArrowKind,
  ): void {
    const near = SCARE.arrow[kind];
    if (Math.abs(point.y - feet.y) > DangerSense.ARROW_HEIGHT) return;
    if (Math.hypot(point.x - feet.x, point.z - feet.z) > near) return;
    this.arrow.copy(point);
    this.arrowSafe = near + SCARE.pets.runPast;
    this.arrowLeft = SCARE.pets.arrowTime;
  }

  public feel(
    { from, to, kind }: ArrowPath,
    feet: THREE.Vector3Like,
    { radius, height }: BodySize,
  ): void {
    const stepX = to.x - from.x;
    const stepZ = to.z - from.z;
    const flat = Math.max(stepX * stepX + stepZ * stepZ, 1e-6);
    const along =
      ((feet.x - from.x) * stepX + (feet.z - from.z) * stepZ) / flat;
    const { passing } = this;
    passing.lerpVectors(from, to, THREE.MathUtils.clamp(along, 0, 1));
    const lift = passing.y - feet.y;
    if (lift < 0 || lift > height) return;
    if (Math.hypot(passing.x - feet.x, passing.z - feet.z) > radius) return;
    this.startle(passing, feet, kind);
  }

  public sense(feet: THREE.Vector3Like): void {
    const { flee, safe, wary, cryGap } = SCARE.pets;
    const wasFleeing = this.fleeing;
    this.fire.senseDanger(feet, wary, this.danger);
    this.fleeing = this.danger.distance < (wasFleeing ? safe : flee);
    this.room = this.fleeing ? safe - this.danger.distance : 0;
    if (this.isStartled) this.shyFromArrow(feet);
    if (!this.fleeing || wasFleeing || this.quietFor < cryGap) return;
    this.quietFor = 0;
    this.onFright();
  }

  public update(delta: number): void {
    this.quietFor += delta;
    this.arrowLeft = Math.max(0, this.arrowLeft - delta);
  }

  private shyFromArrow(feet: THREE.Vector3Like): void {
    const awayX = feet.x - this.arrow.x;
    const awayZ = feet.z - this.arrow.z;
    const distance = Math.hypot(awayX, awayZ);
    const left = this.arrowSafe - distance;
    if (left <= 0) {
      this.arrowLeft = 0;
      return;
    }
    const length = Math.max(distance, 0.1);
    this.danger.awayX += awayX / length;
    this.danger.awayZ += awayZ / length;
    this.room = Math.max(this.room, left);
    this.fleeing = true;
  }
}
