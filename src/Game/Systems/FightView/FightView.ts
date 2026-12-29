import * as THREE from 'three';
import { FIGHT_VIEW } from '../../../Config/fightView';

export default class FightView {
  private static readonly LEAST = 1e-3; // a camera straight above her has no direction, the last one is kept

  private readonly eye: THREE.Vector3;
  private readonly feet: THREE.Vector3;
  private aheadX: number;
  private aheadZ: number;
  private left: number; // time until the fight counts as over

  public constructor(eye: THREE.Vector3) {
    this.eye = eye;
    this.feet = new THREE.Vector3();
    this.aheadX = 0;
    this.aheadZ = 1;
    this.left = 0;
  }

  public get isOn(): boolean {
    return this.left > 0;
  }

  public distanceToInyo(x: number, z: number): number {
    return Math.hypot(this.feet.x - x, this.feet.z - z);
  }

  public isSeen(x: number, z: number): boolean {
    const { side, room, back } = FIGHT_VIEW.seen;
    const depth =
      (x - this.eye.x) * this.aheadX + (z - this.eye.z) * this.aheadZ;
    return (
      depth > -back &&
      Math.abs(this.across(x, z)) < Math.max(0, depth) * side + room
    );
  }

  public waitSpot(x: number, z: number, spot: { x: number; z: number }): void {
    const { behind, side } = FIGHT_VIEW;
    this.place(behind, this.across(x, z) < 0 ? -side : side, spot);
  }

  public perch(from: THREE.Vector3, target: THREE.Vector3): void {
    const { behind, side, up } = FIGHT_VIEW.perch;
    this.place(behind, this.across(from.x, from.z) < 0 ? -side : side, target);
    target.y = this.eye.y + up;
  }

  public update(delta: number, isFighting: boolean, feet: THREE.Vector3): void {
    this.left = isFighting ? FIGHT_VIEW.linger : Math.max(0, this.left - delta);
    this.feet.copy(feet);
    const x = feet.x - this.eye.x;
    const z = feet.z - this.eye.z;
    const length = Math.hypot(x, z);
    if (length < FightView.LEAST) return;
    this.aheadX = x / length;
    this.aheadZ = z / length;
  }

  private across(x: number, z: number): number {
    return (z - this.eye.z) * this.aheadX - (x - this.eye.x) * this.aheadZ;
  }

  private place(
    behind: number,
    side: number,
    spot: { x: number; z: number },
  ): void {
    spot.x = this.eye.x - this.aheadX * behind - this.aheadZ * side;
    spot.z = this.eye.z - this.aheadZ * behind + this.aheadX * side;
  }
}
