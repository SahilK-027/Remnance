import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import type HeightField from '../Terrain/HeightField';
import Trees from '../Trees/Trees';

export default class LeafBurst {
  private static readonly PARKED_Y = -10000;
  private static readonly FALL_SPEED = [0.7, 1.3] as const; // m/s down
  private static readonly DRIFT = 0.6; // m/s sideways at most
  private static readonly SWAY = 0.9; // m/s flutter
  private static readonly SETTLE_LIFE = 6; // s a landed leaf lies before it fades
  private static readonly FADE = 1.5; // s
  private static readonly SEARCH = 5; // m around the hit to find the tree's palette
  private static readonly SPIN_RANGE = 3.2; // rad/s

  private readonly trees: Trees;
  private readonly heightField: HeightField;
  private readonly paint: (
    colors: Float32Array,
    index: number,
    palette: number,
  ) => void;
  private readonly emitters: Float32Array;
  private readonly drift: Float32Array; // x, fall speed, z per leaf
  private readonly phase: Float32Array;
  private readonly lying: Float32Array; // s on the ground, -1 while falling or free
  private readonly geometry: THREE.BufferGeometry;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly alphas: Float32Array;
  private readonly settled: Float32Array;
  private next: number; // pool slot the next leaf takes
  private time: number; // s

  public readonly mesh: THREE.Points;

  public constructor(
    material: THREE.ShaderMaterial,
    trees: Trees,
    heightField: HeightField,
    paint: (colors: Float32Array, index: number, palette: number) => void,
  ) {
    const pool = WEATHER.fallingLeaves.burstPool;
    this.trees = trees;
    this.heightField = heightField;
    this.paint = paint;
    this.emitters = new Float32Array(32 * Trees.EMITTER_STRIDE);
    this.drift = new Float32Array(pool * 3);
    this.phase = new Float32Array(pool);
    this.lying = new Float32Array(pool).fill(-1);
    this.geometry = LeafBurst.createGeometry(pool);
    const array = (name: string): Float32Array =>
      (this.geometry.getAttribute(name) as THREE.BufferAttribute)
        .array as Float32Array;
    this.positions = array('position');
    this.colors = array('aColor');
    this.alphas = array('aAlpha');
    this.settled = array('aSettled');
    this.next = 0;
    this.time = 0;
    this.mesh = new THREE.Points(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = WEATHER.fallingLeaves.renderOrder;
    this.mesh.visible = false;
  }

  public spawn(point: THREE.Vector3): void {
    const { burstCount, burstSpread, burstPool } = WEATHER.fallingLeaves;
    const palette = this.paletteNear(point);
    const count = THREE.MathUtils.randInt(burstCount[0], burstCount[1]);
    for (let n = 0; n < count; n++) {
      const slot = this.next;
      this.next = (this.next + 1) % burstPool;
      const index = slot * 3;
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.random() * burstSpread;
      this.positions[index] = point.x + Math.cos(angle) * reach;
      this.positions[index + 1] = point.y + Math.random() * burstSpread * 0.5;
      this.positions[index + 2] = point.z + Math.sin(angle) * reach;
      this.drift[index] = Math.cos(angle) * LeafBurst.DRIFT * Math.random();
      this.drift[index + 1] = THREE.MathUtils.randFloat(
        LeafBurst.FALL_SPEED[0],
        LeafBurst.FALL_SPEED[1],
      );
      this.drift[index + 2] = Math.sin(angle) * LeafBurst.DRIFT * Math.random();
      this.phase[slot] = Math.random() * Math.PI * 2;
      this.lying[slot] = -1;
      this.alphas[slot] = 1;
      this.settled[slot] = 0;
      this.paint(this.colors, index, palette);
    }
    this.mesh.visible = true;
    this.markDirty();
  }

  public update(delta: number): void {
    if (!this.mesh.visible) return;
    this.time += delta;
    let alive = 0;
    for (let slot = 0; slot < this.lying.length; slot++) {
      const index = slot * 3;
      if ((this.positions[index + 1] ?? 0) <= LeafBurst.PARKED_Y) continue;
      alive++;
      const lying = this.lying[slot] ?? -1;
      if (lying >= 0) this.lie(slot, lying + delta);
      else this.fall(slot, delta);
    }
    if (alive === 0) this.mesh.visible = false;
    this.markDirty();
  }

  public destroy(): void {
    this.geometry.dispose();
    this.mesh.removeFromParent();
  }

  private fall(slot: number, delta: number): void {
    const index = slot * 3;
    const phase = (this.phase[slot] ?? 0) + this.time * 2.3;
    const x =
      (this.positions[index] ?? 0) +
      ((this.drift[index] ?? 0) + Math.sin(phase) * LeafBurst.SWAY) * delta;
    const z =
      (this.positions[index + 2] ?? 0) +
      ((this.drift[index + 2] ?? 0) + Math.cos(phase * 0.83) * LeafBurst.SWAY) *
        delta;
    const y =
      (this.positions[index + 1] ?? 0) - (this.drift[index + 1] ?? 0) * delta;
    const ground = this.heightField.getHeight(x, z) + 0.06;
    this.positions[index] = x;
    this.positions[index + 2] = z;
    this.positions[index + 1] = Math.max(y, ground);
    if (y > ground) return;
    this.lying[slot] = 0;
    this.settled[slot] = 1;
  }

  private lie(slot: number, lying: number): void {
    this.lying[slot] = lying;
    const left = LeafBurst.SETTLE_LIFE - lying;
    this.alphas[slot] = Math.min(1, Math.max(0, left / LeafBurst.FADE));
    if (left > 0) return;
    this.positions[slot * 3 + 1] = LeafBurst.PARKED_Y;
    this.lying[slot] = -1;
  }

  private paletteNear(point: THREE.Vector3): number {
    const count = this.trees.collectLeafEmitters(
      point.x,
      point.z,
      LeafBurst.SEARCH,
      this.emitters,
    );
    let best = -1;
    let bestDistance = Infinity;
    for (let i = 0; i < count; i++) {
      const base = i * Trees.EMITTER_STRIDE;
      const distance =
        ((this.emitters[base] ?? 0) - point.x) ** 2 +
        ((this.emitters[base + 2] ?? 0) - point.z) ** 2;
      if (distance >= bestDistance) continue;
      bestDistance = distance;
      best = this.emitters[base + 4] ?? -1;
    }
    return best;
  }

  private markDirty(): void {
    for (const name of ['position', 'aColor', 'aAlpha', 'aSettled']) {
      (this.geometry.getAttribute(name) as THREE.BufferAttribute).needsUpdate =
        true;
    }
  }

  private static createGeometry(pool: number): THREE.BufferGeometry {
    const { sizeMin, sizeVar } = WEATHER.fallingLeaves;
    const positions = new Float32Array(pool * 3);
    const sizes = new Float32Array(pool);
    const spins = new Float32Array(pool);
    const phases = new Float32Array(pool);
    for (let i = 0; i < pool; i++) {
      positions[i * 3 + 1] = LeafBurst.PARKED_Y;
      sizes[i] = sizeMin + Math.random() * sizeVar;
      spins[i] = (Math.random() * 2 - 1) * LeafBurst.SPIN_RANGE;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute(
      'aColor',
      new THREE.BufferAttribute(new Float32Array(pool * 3), 3),
    );
    geometry.setAttribute('aSpin', new THREE.BufferAttribute(spins, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute(
      'aAlpha',
      new THREE.BufferAttribute(new Float32Array(pool).fill(1), 1),
    );
    geometry.setAttribute(
      'aSettled',
      new THREE.BufferAttribute(new Float32Array(pool), 1),
    );
    return geometry;
  }
}
