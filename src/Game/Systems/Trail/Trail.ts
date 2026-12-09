import { TRAIL } from '../../../Config/mainMap';
import type { TrailSave } from '../../../Types/mainMap';

export default class Trail {
  private readonly ring: Float32Array; // x, z per point, oldest at start
  private readonly last: { x: number; y: number; z: number }; // m, last recorded spot
  private start: number; // ring slot of the oldest point
  private sinceSave: number; // s

  public count: number;
  public isShown: boolean; // drawn on the main map, H toggles it
  public changes: number; // bumped on each new point or toggle

  public constructor(save: TrailSave) {
    this.ring = new Float32Array(TRAIL.maxPoints * 2);
    this.last = { x: 0, y: 0, z: 0 };
    this.start = 0;
    this.sinceSave = 0;
    this.count = 0;
    this.isShown = false;
    this.changes = 0;
    for (let i = 0; i + 1 < save.points.length; i += 2) {
      this.push(save.points[i] ?? 0, save.points[i + 1] ?? 0);
    }
    if (this.count > 0) {
      const [x, z] = this.pointAt(this.count - 1);
      this.last.x = x;
      this.last.z = z;
    }
  }

  public get saveState(): TrailSave {
    const scale = 10 ** TRAIL.precision;
    const points: number[] = [];
    for (let i = 0; i < this.count; i++) {
      const [x, z] = this.pointAt(i);
      points.push(Math.round(x * scale) / scale, Math.round(z * scale) / scale);
    }
    return { points };
  }

  public pointAt(index: number): [number, number] {
    const slot = ((this.start + index) % TRAIL.maxPoints) * 2;
    return [this.ring[slot] ?? 0, this.ring[slot + 1] ?? 0];
  }

  public toggle(): boolean {
    this.isShown = !this.isShown;
    this.changes++;
    return this.isShown;
  }

  public update(
    delta: number,
    position: { readonly x: number; readonly y: number; readonly z: number },
  ): boolean {
    const distance = Math.hypot(
      position.x - this.last.x,
      position.y - this.last.y,
      position.z - this.last.z,
    );
    if (this.count === 0 || distance >= TRAIL.spacing) {
      this.push(position.x, position.z);
      this.last.x = position.x;
      this.last.y = position.y;
      this.last.z = position.z;
    }
    this.sinceSave += delta;
    if (this.sinceSave < TRAIL.saveInterval) return false;
    this.sinceSave = 0;
    return true;
  }

  private push(x: number, z: number): void {
    const slot = ((this.start + this.count) % TRAIL.maxPoints) * 2;
    this.ring[slot] = x;
    this.ring[slot + 1] = z;
    if (this.count < TRAIL.maxPoints) this.count++;
    else this.start = (this.start + 1) % TRAIL.maxPoints;
    this.changes++;
  }
}
