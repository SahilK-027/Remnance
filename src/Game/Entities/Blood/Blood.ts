import * as THREE from 'three';
import type { BloodSetup } from '../../../Types/blood';
import BloodPools from './BloodPools';
import BloodSpray from './BloodSpray';

export default class Blood {
  private static readonly MAX_DELTA = 0.1; // s

  private elapsed: number; // s, drives the pool wobble and shimmer

  public readonly root: THREE.Group;
  public readonly spray: BloodSpray;
  public readonly pools: BloodPools;

  public constructor(setup: BloodSetup) {
    this.elapsed = 0;
    this.root = new THREE.Group();
    this.root.name = 'Blood';
    this.pools = new BloodPools(this.root, setup.heightField, setup.snowLift);
    this.spray = new BloodSpray(this.root, setup.heightField);
    setup.scene.add(this.root);
  }

  public clear(): void {
    this.spray.clear();
    this.pools.clear();
  }

  public update(delta: number): void {
    const step = Math.min(delta, Blood.MAX_DELTA);
    this.elapsed += step;
    this.spray.update(step);
    this.pools.update(step, this.elapsed);
  }

  public destroy(): void {
    this.spray.destroy();
    this.pools.destroy();
    this.root.removeFromParent();
  }
}
