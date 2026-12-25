import * as THREE from 'three';
import { STICK } from '../../../Config/stick';
import fragmentShader from '../../../Shaders/Sword/air.frag';
import vertexShader from '../../../Shaders/Sword/air.vert';
import type { DayPreset } from '../../../Types/dayNight';
import type { StickAirSample } from '../../../Types/stick';
import AirTint from '../../World/WindLines/AirTint';

export default class StickAir {
  private static readonly RENDER_ORDER = 2;
  private static readonly SAMPLES = 40;
  private static readonly STEPS = 5; // points drawn between two frames, so the arc stays round

  private readonly airTint: AirTint;
  private readonly uniforms: Record<
    'uOpacity' | 'uAirScale',
    { value: number }
  >;
  private readonly spare: StickAirSample[];
  private readonly samples: StickAirSample[]; // oldest first
  private readonly geometry: THREE.BufferGeometry;
  private readonly positions: THREE.BufferAttribute;
  private readonly alphas: THREE.BufferAttribute;
  private readonly inner: THREE.Vector3;
  private readonly outer: THREE.Vector3;
  private isCutting: boolean;

  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  public constructor(scene: THREE.Scene) {
    this.airTint = new AirTint();
    this.uniforms = {
      uOpacity: { value: STICK.air.opacity },
      uAirScale: { value: 1 },
    };
    this.spare = Array.from({ length: StickAir.SAMPLES }, () => ({
      inner: new THREE.Vector3(),
      outer: new THREE.Vector3(),
      age: 0,
    }));
    this.samples = [];
    const rows = (StickAir.SAMPLES - 1) * StickAir.STEPS + 1;
    this.positions = StickAir.buffer(rows * 2, 3);
    this.alphas = StickAir.buffer(rows * 2, 1);
    this.geometry = this.createGeometry(rows);
    this.inner = new THREE.Vector3();
    this.outer = new THREE.Vector3();
    this.isCutting = false;
    this.mesh = new THREE.Mesh(this.geometry, this.createMaterial());
    this.mesh.name = 'StickAir';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = StickAir.RENDER_ORDER;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  public update(
    delta: number,
    stick: THREE.Object3D | null, // null while it does not cut
    preset: DayPreset,
    wetness: number,
  ): void {
    if (stick && !this.isCutting) this.clear();
    this.isCutting = stick !== null;
    for (const sample of this.samples) sample.age += delta;
    while ((this.samples[0]?.age ?? 0) > STICK.air.lifetime) this.dropOldest();
    if (stick) this.sample(stick);
    this.mesh.visible = this.samples.length > 1;
    if (!this.mesh.visible) return;
    this.airTint.update(preset, wetness);
    this.uniforms.uAirScale.value = this.airTint.opacity;
    this.draw();
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.mesh.material.dispose();
  }

  private clear(): void {
    this.spare.push(...this.samples.splice(0));
  }

  private dropOldest(): void {
    const oldest = this.samples.shift();
    if (oldest) this.spare.push(oldest);
  }

  private sample(stick: THREE.Object3D): void {
    if (this.spare.length === 0) this.dropOldest();
    const sample = this.spare.pop();
    if (!sample) return;
    const { from, to } = STICK.air;
    stick.updateWorldMatrix(true, false);
    stick.localToWorld(sample.inner.set(0, from, 0));
    stick.localToWorld(sample.outer.set(0, to, 0));
    sample.age = 0;
    this.samples.push(sample);
  }

  private draw(): void {
    const { samples, inner, outer, positions, alphas } = this;
    const steps = StickAir.STEPS;
    const rows = (samples.length - 1) * steps + 1;
    const { lifetime, taper } = STICK.air;
    const { lerp, smoothstep } = THREE.MathUtils;
    for (let row = 0; row < rows; row++) {
      const index = Math.min(samples.length - 2, Math.floor(row / steps));
      const share = row / steps - index;
      const start = samples[index];
      const end = samples[index + 1];
      if (!start || !end) continue;
      const before = samples[index - 1] ?? start;
      const after = samples[index + 2] ?? end;
      StickAir.curve(
        inner,
        before.inner,
        start.inner,
        end.inner,
        after.inner,
        share,
      );
      StickAir.curve(
        outer,
        before.outer,
        start.outer,
        end.outer,
        after.outer,
        share,
      );
      const fresh = 1 - lerp(start.age, end.age, share) / lifetime;
      const along = row / (rows - 1);
      inner.lerp(outer, (1 - along) * taper);
      const alpha =
        fresh *
        smoothstep(along, 0, 0.4) *
        (1 - smoothstep(along, 0.8, 1) * 0.7);
      positions.setXYZ(row * 2, inner.x, inner.y, inner.z);
      positions.setXYZ(row * 2 + 1, outer.x, outer.y, outer.z);
      alphas.setX(row * 2, alpha);
      alphas.setX(row * 2 + 1, alpha);
    }
    positions.needsUpdate = true;
    alphas.needsUpdate = true;
    this.geometry.setDrawRange(0, (rows - 1) * 6);
  }

  private createGeometry(rows: number): THREE.BufferGeometry {
    const across = StickAir.buffer(rows * 2, 1);
    const index: number[] = [];
    for (let row = 0; row < rows; row++) {
      across.setX(row * 2 + 1, 1);
      const at = row * 2;
      if (row < rows - 1)
        index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    geometry.setAttribute('aAlpha', this.alphas);
    geometry.setAttribute('aAcross', across);
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    return geometry;
  }

  private createMaterial(): THREE.ShaderMaterial {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      defines: { FOG_PER_VERTEX: '' },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader,
    });
    Object.assign(material.uniforms, this.uniforms, {
      uColor: { value: this.airTint.color },
    });
    return material;
  }

  private static buffer(count: number, size: number): THREE.BufferAttribute {
    return new THREE.BufferAttribute(new Float32Array(count * size), size);
  }

  private static curve(
    out: THREE.Vector3,
    before: THREE.Vector3,
    start: THREE.Vector3,
    end: THREE.Vector3,
    after: THREE.Vector3,
    share: number,
  ): void {
    const square = share * share;
    const cube = square * share;
    out
      .copy(before)
      .multiplyScalar((-cube + 2 * square - share) / 2)
      .addScaledVector(start, (3 * cube - 5 * square + 2) / 2)
      .addScaledVector(end, (-3 * cube + 4 * square + share) / 2)
      .addScaledVector(after, (cube - square) / 2);
  }
}
