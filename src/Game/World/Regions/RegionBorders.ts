import * as THREE from 'three';
import type { RegionBordersSetup } from '../../../Types/regions';
import type Regions from '../../Sim/Regions/Regions';
import BorderColliders from './BorderColliders';
import Fences from './Fences';
import LightWall from './LightWall';

export default class RegionBorders {
  private readonly regions: Regions;
  private readonly colliders: BorderColliders;

  public readonly fences: Fences;
  public readonly wall: LightWall;
  public readonly group: THREE.Group;

  public get wallNearest(): THREE.Vector3 | null {
    return this.wall.nearest;
  }

  public constructor({
    scene,
    regions,
    heightField,
    physics,
    fenceModel,
    openPairs,
  }: RegionBordersSetup) {
    this.regions = regions;
    this.fences = new Fences(regions, heightField, fenceModel, openPairs);
    this.wall = new LightWall(regions, openPairs);
    this.colliders = new BorderColliders(physics, regions, openPairs);
    this.group = new THREE.Group();
    this.group.add(this.fences.group, this.wall.mesh, this.wall.mirror);
    scene.add(this.group);
  }

  public get colliderCount(): number {
    return this.colliders.count;
  }

  public openPairs(keys: readonly string[]): void {
    for (const key of keys) {
      const index = this.regions.pairs.findIndex((pair) => pair.key === key);
      if (index < 0) continue;
      this.fences.removePair(index);
      this.wall.removePair(index);
      this.colliders.removePair(index);
    }
  }

  public deflected(point: THREE.Vector3, collider: number): void {
    if (this.colliders.owns(collider)) this.wall.impact(point);
  }

  public update(focus: THREE.Vector3, delta: number): void {
    this.fences.update(focus);
    this.wall.update(focus, delta);
  }

  public destroy(): void {
    this.fences.destroy();
    this.wall.destroy();
    this.colliders.destroy();
    this.group.removeFromParent();
  }
}
