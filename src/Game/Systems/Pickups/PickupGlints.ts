import * as THREE from 'three';
import { PICKUP_GLINT } from '../../../Config/pickups';
import type { BatEffects } from '../../../Types/bats';
import type { GlintEntry } from '../../../Types/pickups';

export default class PickupGlints {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly entries: GlintEntry[];
  private readonly effects: Pick<BatEffects, 'emitSparkles'>;
  private readonly point: THREE.Vector3;
  private readonly feet: THREE.Vector3;
  private readonly visit: (x: number, y: number, z: number) => void;
  private radius: number;
  private wait: number;

  public constructor(
    effects: Pick<BatEffects, 'emitSparkles'>,
    entries: GlintEntry[],
  ) {
    this.effects = effects;
    this.entries = entries;
    this.point = new THREE.Vector3();
    this.feet = new THREE.Vector3();
    this.radius = 0;
    this.wait = 0;
    this.visit = (x, y, z) => {
      this.sparkle(x, y, z);
    };
  }

  public add(entry: GlintEntry): void {
    this.entries.push(entry);
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = PICKUP_GLINT.every;
    this.feet.copy(feet);
    for (const { source, radius } of this.entries) {
      this.radius = radius;
      source.forEachGlint(this.visit);
    }
  }

  private sparkle(x: number, y: number, z: number): void {
    const away = (x - this.feet.x) ** 2 + (z - this.feet.z) ** 2;
    if (away > this.radius * this.radius) return;
    if (Math.abs(y - this.feet.y) > this.radius) return;
    this.point.set(x, y + PICKUP_GLINT.lift, z);
    this.effects.emitSparkles(this.point, PickupGlints.UP, PICKUP_GLINT.count);
  }
}
