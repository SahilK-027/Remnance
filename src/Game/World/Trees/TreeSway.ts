import * as THREE from 'three';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import type { TreeSharedUniforms, TreeSwaySetup } from '../../../Types/trees';
import type TreeBends from './TreeBends';

export default class TreeSway {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly WIDEST_SWING = 1.36; // all three waves of angleAt at their peak

  private readonly rows: Float32Array;
  private readonly fieldCount: number;
  private readonly bends: TreeBends | null;
  private readonly height: number;
  private readonly strength: number;
  private readonly uniforms: TreeSharedUniforms; // sway repeats what Shaders/Patches/TreeWind does with them, keep the two alike

  public constructor(setup: TreeSwaySetup) {
    this.rows = setup.rows;
    this.fieldCount = setup.fieldCount;
    this.bends = setup.bends;
    this.height = setup.height;
    this.strength = setup.strength;
    this.uniforms = setup.uniforms;
  }

  public get reach(): number {
    return (
      TreeSway.WIDEST_SWING *
      this.uniforms.uWindStrength.value *
      this.strength *
      this.height
    );
  }

  public carry(tree: number, point: THREE.Vector3): THREE.Vector3 {
    const { rows } = this;
    const row = tree * this.fieldCount;
    this.sway(tree, point);
    this.bends?.apply(tree, point);
    point
      .multiplyScalar(rows[row + PLACEMENT_FIELD.scale] ?? 1)
      .applyAxisAngle(TreeSway.UP, rows[row + PLACEMENT_FIELD.yaw] ?? 0);
    point.x += rows[row + PLACEMENT_FIELD.x] ?? 0;
    point.y += rows[row + PLACEMENT_FIELD.groundY] ?? 0;
    point.z += rows[row + PLACEMENT_FIELD.z] ?? 0;
    return point;
  }

  public sway(tree: number, point: THREE.Vector3): THREE.Vector3 {
    const row = tree * this.fieldCount;
    const x = this.rows[row + PLACEMENT_FIELD.x] ?? 0;
    const z = this.rows[row + PLACEMENT_FIELD.z] ?? 0;
    const share = THREE.MathUtils.clamp(point.y / this.height, 0, 1);
    const angle = this.angleAt(x, z, share);
    const along = Math.sin(angle) * share * this.height;
    const wind = this.uniforms.uWindDirection.value;
    point.x += wind.x * along;
    point.z += wind.y * along;
    point.y += (Math.cos(angle) - 1) * share * this.height;
    return point;
  }

  private angleAt(x: number, z: number, share: number): number {
    const time = this.uniforms.uWindTime.value;
    const phase = x * 1.6180339887 + z * 2.3999632;
    const upper = Math.max(0, (share - 0.55) / 0.45);
    const swing =
      Math.sin(time * 0.52 + phase) +
      Math.sin(time * 1.8 + phase * 1.37) * 0.28 +
      Math.sin(time * 6 + phase * 2.91) * 0.08 * upper;
    return (
      swing * this.uniforms.uWindStrength.value * this.strength * share ** 3
    );
  }
}
