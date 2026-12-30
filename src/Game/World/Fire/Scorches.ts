import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import type { ScorchUniforms } from '../../../Types/fire';
import type FlameCards from './FlameCards';

interface Scorch {
  readonly mark: THREE.Vector4; // shared with the shader
  readonly flame: THREE.Vector3;
  readonly aside: THREE.Vector3; // along the surface, level
  readonly seed: number;
  age: number;
}

export default class Scorches {
  private static readonly SAME_SPOT = 0.25; // a hit this near an old mark lights that one again
  private static readonly OFF_WALL = 0.08;
  private static readonly SIDES = [
    [0, 0.04],
    [-0.13, -0.05],
    [0.12, -0.08],
  ] as const; // aside and up for each flame

  private readonly scorches: Scorch[]; // the oldest first

  public readonly uniforms: ScorchUniforms;

  public constructor() {
    this.scorches = [];
    this.uniforms = {
      uScorches: {
        value: Array.from(
          { length: FIRE.scorch.slots },
          () => new THREE.Vector4(),
        ),
      },
      uScorchCount: { value: 0 },
    };
  }

  public get isBurning(): boolean {
    return this.first !== null;
  }

  public get first(): THREE.Vector3 | null {
    return (
      this.scorches.find(({ age }) => age < FIRE.scorch.burnTime)?.flame ?? null
    );
  }

  public ignite(point: THREE.Vector3, normal: THREE.Vector3): void {
    const known = this.scorches.find(
      ({ mark }) =>
        Math.hypot(mark.x - point.x, mark.y - point.y, mark.z - point.z) <
        Scorches.SAME_SPOT,
    );
    if (known) {
      known.age = Math.min(known.age, 0.5);
      return;
    }
    const { uScorches, uScorchCount } = this.uniforms;
    const oldest =
      this.scorches.length === FIRE.scorch.slots
        ? this.scorches.shift()
        : undefined;
    const mark = oldest?.mark ?? uScorches.value[this.scorches.length];
    if (!mark) return;
    mark.set(point.x, point.y, point.z, 0);
    const aside = new THREE.Vector3(normal.z, 0, -normal.x);
    if (aside.lengthSq() < 0.01) aside.set(1, 0, 0);
    this.scorches.push({
      mark,
      flame: point.clone().addScaledVector(normal, Scorches.OFF_WALL),
      aside: aside.normalize(),
      seed: Math.random(),
      age: 0,
    });
    uScorchCount.value = this.scorches.length;
  }

  public addFlames(cards: FlameCards): void {
    const { burnTime, flameSize, smokeSize } = FIRE.scorch;
    const { smoothstep } = THREE.MathUtils;
    for (const { flame, aside, seed, age } of this.scorches) {
      if (age > burnTime + FIRE.flames.smokeTime) continue;
      const heat =
        smoothstep(age, 0, 0.3) *
        (1 - smoothstep(age, burnTime * 0.55, burnTime));
      Scorches.SIDES.forEach(([side, up], index) => {
        const roll = (seed + index * 0.61) % 1;
        cards.addFlame(
          flame.x + aside.x * side,
          flame.y + up,
          flame.z + aside.z * side,
          flameSize * (0.75 + 0.35 * roll),
          roll,
          heat,
        );
      });
      cards.addEmber(flame.x, flame.y, flame.z, seed, age, heat);
      cards.addSmoke(
        flame.x,
        flame.y + flameSize * 0.7,
        flame.z,
        seed,
        age,
        smokeSize,
        0.8,
        burnTime * 0.8,
      );
    }
  }

  public update(delta: number): void {
    const { radius, burnTime } = FIRE.scorch;
    for (const scorch of this.scorches) {
      scorch.age += delta;
      const grown = THREE.MathUtils.smoothstep(scorch.age, 0, burnTime * 0.8);
      scorch.mark.w = Math.max(scorch.mark.w, radius * grown);
    }
  }
}
