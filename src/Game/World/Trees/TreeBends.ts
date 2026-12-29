import * as THREE from 'three';
import { BEND_FIELD } from '../../../Config/placement';
import { TREES } from '../../../Config/trees';
import type { PlacementSet } from '../../../Types/placement';

export default class TreeBends {
  private readonly rows: Float32Array;
  private readonly fieldCount: number;

  public readonly reach: number; // at scale 1, the furthest a crown stands off its foot

  public constructor({ types, fieldCount }: PlacementSet) {
    this.rows = types[0] ?? new Float32Array();
    this.fieldCount = fieldCount;
    this.reach = this.findReach();
  }

  public isBent(instance: number): boolean {
    return this.lean(instance) !== 0 || this.top(instance) !== 0;
  }

  public lean(instance: number): number {
    return this.rows[instance * this.fieldCount + BEND_FIELD.lean] ?? 0;
  }

  public top(instance: number): number {
    return this.rows[instance * this.fieldCount + BEND_FIELD.top] ?? 0;
  }

  public way(instance: number): number {
    return this.rows[instance * this.fieldCount + BEND_FIELD.way] ?? 0;
  }

  public tiltAt(instance: number, height: number): number {
    const share = THREE.MathUtils.clamp(height / TREES.bend.crownFrom, 0, 1);
    return THREE.MathUtils.lerp(this.lean(instance), this.top(instance), share);
  }

  public apply(instance: number, point: THREE.Vector3): THREE.Vector3 {
    if (!this.isBent(instance)) return point;
    const { crownFrom, root, footHeight } = TREES.bend;
    const height = point.y < footHeight ? point.y - root : point.y;
    const lean = this.lean(instance);
    const tilt = this.tiltAt(instance, height);
    const rate = (this.top(instance) - lean) / crownFrom;
    const over = height - THREE.MathUtils.clamp(height, 0, crownFrom);
    const sin = Math.sin(this.way(instance));
    const cos = Math.cos(this.way(instance));
    const ahead = point.x * sin + point.z * cos;
    const aside = point.x * cos - point.z * sin;
    const along =
      (Math.cos(lean) - Math.cos(tilt)) / rate +
      Math.sin(tilt) * over +
      ahead * Math.cos(tilt);
    const up =
      (Math.sin(tilt) - Math.sin(lean)) / rate +
      Math.cos(tilt) * over -
      ahead * Math.sin(tilt);
    return point.set(along * sin + aside * cos, up, along * cos - aside * sin);
  }

  private findReach(): number {
    const crown = new THREE.Vector3();
    let reach = 0;
    for (let i = 0; i < this.rows.length / this.fieldCount; i++) {
      this.apply(i, crown.set(0, TREES.bend.crownFrom, 0));
      reach = Math.max(reach, Math.hypot(crown.x, crown.z));
    }
    return reach;
  }
}
