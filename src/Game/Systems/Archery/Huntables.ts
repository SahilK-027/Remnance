import * as THREE from 'three';
import type { Huntable, HuntHit } from '../../../Types/archery';

export default class Huntables {
  private readonly list: Huntable[];
  private readonly candidate: HuntHit;

  public readonly hit: HuntHit;
  public target: Huntable | null;

  public constructor() {
    this.list = [];
    this.candidate = { index: -1, distance: 0, point: new THREE.Vector3() };
    this.hit = { index: -1, distance: 0, point: new THREE.Vector3() };
    this.target = null;
  }

  public add(huntable: Huntable): void {
    if (!this.list.includes(huntable)) this.list.push(huntable);
  }

  public remove(huntable: Huntable): void {
    const index = this.list.indexOf(huntable);
    if (index !== -1) this.list.splice(index, 1);
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
  ): boolean {
    this.target = null;
    for (const huntable of this.list) {
      if (!huntable.raycast(origin, direction, length, this.candidate))
        continue;
      if (this.target && this.candidate.distance >= this.hit.distance) continue;
      this.target = huntable;
      this.hit.index = this.candidate.index;
      this.hit.distance = this.candidate.distance;
      this.hit.point.copy(this.candidate.point);
    }
    return this.target !== null;
  }

  public leadDistance(origin: THREE.Vector3, direction: THREE.Vector3): number {
    let nearest = -1;
    for (const huntable of this.list) {
      const distance = huntable.leadDistance?.(origin, direction) ?? -1;
      if (distance >= 0 && (nearest < 0 || distance < nearest))
        nearest = distance;
    }
    return nearest;
  }
}
