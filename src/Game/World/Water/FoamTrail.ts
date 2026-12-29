import { WATER_FOAM } from '../../../Config/waterFoam';
import type { TrailSample } from '../../../Types/waterFoam';

export default class FoamTrail {
  private static readonly FAINTEST = 0.01;

  private readonly life: number;
  private readonly samples: readonly TrailSample[]; // a ring, the newest at `newest`
  private readonly head: TrailSample; // moves with the swimmer, not laid yet
  private newest: number;
  private laid: number;
  private wait: number;
  private seenAt: number; // time it last left visible foam

  public constructor(life: number) {
    this.life = life;
    this.samples = Array.from({ length: WATER_FOAM.trail.samples }, () =>
      FoamTrail.createSample(),
    );
    this.head = FoamTrail.createSample();
    this.newest = 0;
    this.laid = 0;
    this.wait = 0;
    this.seenAt = -Infinity;
  }

  public get length(): number {
    return this.laid + 1;
  }

  public at(index: number): TrailSample {
    if (index <= 0) return this.head;
    const { length } = this.samples;
    const slot = (this.newest - index + 1 + length) % length;
    return this.samples[slot] ?? this.head;
  }

  public hurry(age: number): void {
    if (age <= 0) return;
    for (let row = 1; row < this.length; row++) this.at(row).hurry += age;
  }

  public step(
    time: number,
    x: number,
    z: number,
    yaw: number,
    strength: number,
    left = strength,
    right = strength,
  ): boolean {
    const { jump } = WATER_FOAM.trail;
    const { head } = this;
    const moved = Math.hypot(x - head.x, z - head.z);
    if (moved > jump) this.laid = 0;
    if (strength > FoamTrail.FAINTEST) this.seenAt = time;
    head.x = x;
    head.z = z;
    head.sideX = Math.cos(yaw);
    head.sideZ = -Math.sin(yaw);
    head.time = time;
    head.distance += Math.min(moved, jump);
    head.strength = strength;
    head.left = left;
    head.right = right;
    const isShown = time - this.seenAt < this.life;
    if (!isShown) this.laid = 0;
    while (this.laid > 0 && time - this.at(this.laid).time >= this.life)
      this.laid--;
    return isShown;
  }

  public lay(delta: number): void {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = WATER_FOAM.trail.every;
    this.newest = (this.newest + 1) % this.samples.length;
    const sample = this.samples[this.newest];
    if (sample) Object.assign(sample, this.head);
    this.laid = Math.min(this.laid + 1, this.samples.length);
  }

  private static createSample(): TrailSample {
    return {
      x: 0,
      z: 0,
      sideX: 1,
      sideZ: 0,
      time: 0,
      distance: 0,
      strength: 0,
      left: 0,
      right: 0,
      hurry: 0,
    };
  }
}
