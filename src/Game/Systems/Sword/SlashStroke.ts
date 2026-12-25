import * as THREE from 'three';
import glowFragmentShader from '../../../Shaders/Sword/slashGlow.frag';
import glowVertexShader from '../../../Shaders/Sword/slashGlow.vert';
import trailFragmentShader from '../../../Shaders/Sword/slashTrail.frag';
import trailVertexShader from '../../../Shaders/Sword/slashTrail.vert';
import vapourFragmentShader from '../../../Shaders/Sword/slashVapour.frag';
import vapourVertexShader from '../../../Shaders/Sword/slashVapour.vert';
import type { SlashLook, SlashSample } from '../../../Types/sword';
import { splinePoint } from '../../Utils/splinePoint';
import { createSlashMaterial } from './slashMaterial';

type SlashMesh = THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

export default class SlashStroke {
  private static readonly VAPOUR_ORDER = 6; // all under the flames, the torch's is 10
  private static readonly TRAIL_ORDER = 7;
  private static readonly LINE_ORDER = 8;
  private static readonly GLOW_ORDER = 9; // over the line, so its edges melt into the glow
  private static readonly SAMPLES = 36;
  private static readonly STEPS = 8; // rows drawn between two samples, so the arc stays round
  private static readonly ROWS =
    (SlashStroke.SAMPLES - 1) * SlashStroke.STEPS + 1;
  private static readonly TEXELS = 4;
  private static readonly KEYS_PER_SECOND = 30; // of the clips, one sample is kept at each, where the blade's path is exact
  private static readonly COLUMNS = 13;
  private static readonly SIDES = 15; // corners round the glow, the first repeated to close it
  private static readonly OPEN_BY = 0.42; // age at which the slash has drifted all the way out
  private static readonly CLOSE_TIME = 0.067; // time the end takes to narrow to a point
  private static readonly FULL_FROM = 0.5; // looks fuller than this get the sheet and vapour
  private static readonly QUIET = 0.02; // strength under which nothing is drawn yet

  private readonly samples: SlashSample[];
  private readonly rows: Float32Array;
  private readonly path: THREE.DataTexture;
  private readonly trail: SlashMesh;
  private readonly vapour: SlashMesh;
  private readonly glow: SlashMesh;
  private readonly line: SlashMesh;
  private readonly base: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private readonly across: THREE.Vector3;
  private readonly along: THREE.Vector3;
  private readonly normal: THREE.Vector3;
  private readonly turned: THREE.Vector3;
  private look: SlashLook;
  private count: number;
  private isOpen: boolean; // the blade is still drawing it
  private travelled: number; // the tip's whole way since the slash began, also after it closed
  private strokeEnd: number; // the tip's way when the slash was last strong enough to show
  private closing: number; // 0 while it is cut to 1 once its end has narrowed

  public readonly group: THREE.Group; // moves with Inyo, so the slash does too

  public constructor(look: SlashLook) {
    const { ROWS, TEXELS, COLUMNS, SIDES } = SlashStroke;
    this.look = look;
    this.samples = Array.from({ length: SlashStroke.SAMPLES }, () => ({
      base: new THREE.Vector3(),
      tip: new THREE.Vector3(),
      time: 0,
      age: 0,
      strength: 0,
      distance: 0,
      run: 0,
      reach: 0,
    }));
    this.rows = new Float32Array(ROWS * TEXELS * 4);
    this.path = new THREE.DataTexture(
      this.rows,
      TEXELS,
      ROWS,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    const uPath = { value: this.path };
    const uSeed = { value: 0 };
    this.vapour = SlashStroke.createMesh(
      SlashStroke.createGrid([0], COLUMNS),
      createSlashMaterial(
        vapourVertexShader,
        vapourFragmentShader,
        { uPath, uSeed },
        THREE.DoubleSide,
      ),
      SlashStroke.VAPOUR_ORDER,
    );
    this.trail = SlashStroke.createMesh(
      SlashStroke.createGrid([0], COLUMNS),
      createSlashMaterial(
        trailVertexShader,
        trailFragmentShader,
        { uPath, uSeed },
        THREE.DoubleSide,
      ),
      SlashStroke.TRAIL_ORDER,
    );
    const glowMaterial = createSlashMaterial(
      glowVertexShader,
      glowFragmentShader,
      { uPath, uFull: { value: 0 } },
    );
    this.glow = SlashStroke.createMesh(
      SlashStroke.createGrid([0, 1], SIDES),
      glowMaterial,
      SlashStroke.GLOW_ORDER,
    );
    this.line = SlashStroke.createMesh(
      SlashStroke.createGrid([2], SIDES),
      glowMaterial,
      SlashStroke.LINE_ORDER,
    );
    this.base = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.across = new THREE.Vector3();
    this.along = new THREE.Vector3();
    this.normal = new THREE.Vector3(0, 1, 0);
    this.turned = new THREE.Vector3();
    this.count = 0;
    this.isOpen = false;
    this.travelled = 0;
    this.strokeEnd = 0;
    this.closing = 0;
    this.group = new THREE.Group();
    this.group.name = 'SlashStroke';
    this.group.add(this.vapour, this.trail, this.glow, this.line);
    this.group.visible = false;
  }

  public get age(): number {
    return this.count === 0 ? Infinity : (this.samples[0]?.age ?? 0);
  }

  public start(look: SlashLook): void {
    this.look = look;
    this.count = 0;
    this.isOpen = true;
    this.travelled = 0;
    this.strokeEnd = 0;
    this.closing = 0;
    const isFull = look.full > SlashStroke.FULL_FROM;
    this.trail.visible = isFull;
    this.vapour.visible = isFull;
    this.line.visible = !isFull;
    const { uSeed } = this.trail.material.uniforms;
    const { uFull } = this.glow.material.uniforms;
    if (uSeed) uSeed.value = Math.random() * 20;
    if (uFull) uFull.value = isFull ? 1 : 0;
  }

  public close(): void {
    this.isOpen = false;
  }

  public draw(
    base: THREE.Vector3,
    tip: THREE.Vector3,
    time: number,
    strength: number,
    reach: number,
  ): void {
    if (!this.isOpen) return;
    this.dropSpare();
    const from = this.samples[this.count - 1];
    const sample = this.samples[this.count];
    if (!sample) return;
    this.count++;
    const step = from ? from.tip.distanceTo(tip) : 0;
    const isShown = strength > SlashStroke.QUIET;
    sample.run = isShown ? (from?.run ?? 0) + step : 0;
    sample.base.copy(base);
    sample.tip.copy(tip);
    sample.time = time;
    sample.age = 0;
    sample.strength = strength;
    sample.reach = reach;
    sample.distance = this.travelled;
    if (isShown) this.strokeEnd = this.travelled;
  }

  public travel(distance: number): void {
    if (this.count > 0) this.travelled += distance;
  }

  public update(delta: number, place: THREE.Vector3): void {
    const { count, samples, look } = this;
    for (let i = 0; i < count; i++) {
      const sample = samples[i];
      if (sample) sample.age += delta;
    }
    const isCut = this.isOpen && this.strokeEnd === this.travelled;
    this.closing = isCut
      ? 0
      : Math.min(1, this.closing + delta / SlashStroke.CLOSE_TIME);
    const newest = samples[count - 1];
    if (!this.isOpen && newest && newest.age > look.life) this.count = 0;
    this.group.visible = this.count > 1;
    if (!this.group.visible) return;
    this.group.position.copy(place);
    this.build();
  }

  public destroy(): void {
    this.group.removeFromParent();
    for (const mesh of [this.vapour, this.trail, this.glow, this.line]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    this.path.dispose();
  }

  private dropSpare(): void {
    const { samples, count } = this;
    const last = samples[count - 1];
    const before = samples[count - 2];
    if (!last || !before) return;
    const rate = SlashStroke.KEYS_PER_SECOND;
    const key = Math.round(last.time * rate);
    if (key !== Math.round(before.time * rate)) return;
    const isCloser =
      Math.abs(last.time * rate - key) < Math.abs(before.time * rate - key);
    if (isCloser) {
      samples[count - 2] = last;
      samples[count - 1] = before;
    }
    this.count--;
  }

  private build(): void {
    const { STEPS, COLUMNS, SIDES } = SlashStroke;
    const spans = (this.count - 1) * STEPS;
    for (let row = 0; row <= spans; row++) this.buildRow(row);
    this.path.needsUpdate = true;
    const sheet = spans * (COLUMNS - 1) * 6;
    this.vapour.geometry.setDrawRange(0, sheet);
    this.trail.geometry.setDrawRange(0, sheet);
    this.glow.geometry.setDrawRange(0, spans * (SIDES - 1) * 12);
    this.line.geometry.setDrawRange(0, spans * (SIDES - 1) * 6);
  }

  private buildRow(row: number): void {
    const { samples, count, base, tip, across, along, normal, turned } = this;
    const { lerp, smoothstep } = THREE.MathUtils;
    const index = Math.min(count - 2, Math.floor(row / SlashStroke.STEPS));
    const share = row / SlashStroke.STEPS - index;
    const start = samples[index];
    const end = samples[index + 1];
    if (!start || !end) return;
    const before = index > 0 ? (samples[index - 1] ?? start) : start;
    const after = index + 2 < count ? (samples[index + 2] ?? end) : end;
    splinePoint(base, before.base, start.base, end.base, after.base, share);
    splinePoint(tip, before.tip, start.tip, end.tip, after.tip, share);
    const age = Math.min(1, lerp(start.age, end.age, share) / this.look.life);
    const distance = lerp(start.distance, end.distance, share);
    const drift =
      lerp(start.reach, end.reach, share) *
      smoothstep(age, 0, SlashStroke.OPEN_BY);
    across.copy(tip).sub(base).normalize();
    base.addScaledVector(across, drift * 0.72);
    tip.addScaledVector(across, drift);
    along
      .lerpVectors(before.tip, start.tip, share)
      .negate()
      .addScaledVector(end.tip, 1 - share)
      .addScaledVector(after.tip, share);
    turned.crossVectors(along, across);
    if (turned.lengthSq() > 1e-8) normal.copy(turned).normalize();
    const left = Math.max(0, this.strokeEnd - distance);
    const run = Math.min(
      lerp(start.run, end.run, share),
      left * 1.8 + (1 - this.closing) * 2.4,
    );
    const at = row * SlashStroke.TEXELS * 4;
    const { rows } = this;
    base.toArray(rows, at);
    rows[at + 3] = distance;
    tip.toArray(rows, at + 4);
    rows[at + 7] = age;
    normal.toArray(rows, at + 8);
    rows[at + 11] = lerp(start.strength, end.strength, share);
    rows[at + 12] = run;
    rows[at + 13] = this.travelled - distance;
  }

  private static createGrid(
    layers: readonly number[], // sheets side by side in every row, by the number the shader knows them by
    columns: number,
  ): THREE.BufferGeometry {
    const width = layers.length * columns;
    const count = SlashStroke.ROWS * width;
    const row = new Float32Array(count);
    const across = new Float32Array(count);
    const layer = new Float32Array(count);
    const index: number[] = [];
    for (let at = 0; at < count; at++) {
      const place = at % width;
      const column = place % columns;
      row[at] = Math.floor(at / width);
      across[at] = column / (columns - 1);
      layer[at] = layers[Math.floor(place / columns)] ?? 0;
      const next = at + width;
      if (next >= count || column === columns - 1) continue;
      index.push(at, at + 1, next, next, at + 1, next + 1);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('aRow', new THREE.BufferAttribute(row, 1));
    geometry.setAttribute('aAcross', new THREE.BufferAttribute(across, 1));
    geometry.setAttribute('aLayer', new THREE.BufferAttribute(layer, 1));
    geometry.setIndex(index);
    return geometry;
  }

  private static createMesh(
    geometry: THREE.BufferGeometry,
    material: THREE.ShaderMaterial,
    renderOrder: number,
  ): SlashMesh {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    return mesh;
  }
}
