import * as THREE from 'three';
import { GLIDER } from '../../../Config/glider';
import type { GliderTrailParams } from '../../../Types/glider';

export default class GliderRibbon {
  private static readonly RENDER_ORDER = 2;

  private readonly params: Readonly<GliderTrailParams>;
  private readonly size: number;
  private readonly start: number; // place in the air pattern where a new trail begins
  private readonly positions: Float32Array; // ring buffer of xyz samples
  private readonly ages: Float32Array;
  private readonly flown: Float32Array; // distance along the trail at each sample
  private readonly vertices: Float32Array;
  private readonly alphas: Float32Array;
  private readonly air: Float32Array; // distance flown, share of life gone
  private readonly geometry: THREE.BufferGeometry;
  private readonly point: THREE.Vector3;
  private readonly tangent: THREE.Vector3;
  private readonly view: THREE.Vector3;
  private readonly across: THREE.Vector3;
  private head: number; // index of the newest sample
  private count: number;

  public readonly mesh: THREE.Mesh;

  public constructor(
    params: Readonly<GliderTrailParams>,
    material: THREE.Material,
    start: number,
  ) {
    this.params = params;
    this.size = GLIDER.trail.points;
    this.start = start;
    this.positions = new Float32Array(this.size * 3);
    this.ages = new Float32Array(this.size);
    this.flown = new Float32Array(this.size);
    this.vertices = new Float32Array(this.size * 2 * 3);
    this.alphas = new Float32Array(this.size * 2);
    this.air = new Float32Array(this.size * 2 * 2);
    this.geometry = this.createGeometry();
    this.point = new THREE.Vector3();
    this.tangent = new THREE.Vector3();
    this.view = new THREE.Vector3();
    this.across = new THREE.Vector3();
    this.head = 0;
    this.count = 0;
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = GliderRibbon.RENDER_ORDER;
    this.mesh.visible = false;
  }

  public get hasTrail(): boolean {
    return this.count > 1;
  }

  public emit(position: THREE.Vector3): void {
    const minimum = GLIDER.trail.minSegment;
    const newest = this.head * 3;
    let flown = this.start;
    if (this.count > 0) {
      const dx = position.x - (this.positions[newest] ?? 0);
      const dy = position.y - (this.positions[newest + 1] ?? 0);
      const dz = position.z - (this.positions[newest + 2] ?? 0);
      const step = Math.hypot(dx, dy, dz);
      if (step < minimum) return;
      flown = (this.flown[this.head] ?? 0) + step;
    }
    this.head = (this.head + 1) % this.size;
    this.write(this.head, position);
    this.flown[this.head] = flown;
    if (this.count < this.size) this.count++;
  }

  public update(
    delta: number,
    cameraPosition: THREE.Vector3,
    speedAlpha: number,
  ): void {
    if (this.count === 0) return;
    const { lifetime, width, drift } = this.params;

    let alive = 0;
    for (let i = 0; i < this.count; i++) {
      const index = this.sampleIndex(i);
      this.ages[index] = (this.ages[index] ?? 0) + delta;
      if ((this.ages[index] ?? 0) <= lifetime) alive = i + 1;
    }
    this.count = alive;
    if (alive < 2) {
      this.geometry.setDrawRange(0, 0);
      this.mesh.visible = false;
      return;
    }

    const { headFade, headWidth, headTaper, lengthFadePow, spread } =
      GLIDER.trail;
    for (let i = 0; i < alive; i++) {
      const index = this.sampleIndex(i);
      this.read(index, this.point);
      const before = this.sampleIndex(Math.max(0, i - 1)) * 3;
      const after = this.sampleIndex(Math.min(alive - 1, i + 1)) * 3;
      this.tangent.set(
        (this.positions[before] ?? 0) - (this.positions[after] ?? 0),
        (this.positions[before + 1] ?? 0) - (this.positions[after + 1] ?? 0),
        (this.positions[before + 2] ?? 0) - (this.positions[after + 2] ?? 0),
      );
      const along = i / (alive - 1);
      const taper = THREE.MathUtils.smoothstep(
        Math.min(1, along / headTaper),
        0,
        1,
      );
      const gone = Math.min(1, (this.ages[index] ?? 0) / lifetime);
      const halfWidth =
        width *
        0.5 *
        THREE.MathUtils.lerp(headWidth, 1, taper) *
        THREE.MathUtils.lerp(1, spread, gone);
      const flown = this.flown[index] ?? 0;
      const sway = drift * gone;
      this.point.x += sway * Math.sin(flown * 1.3);
      this.point.y += sway * Math.sin(flown * 0.9 + 2);
      this.point.z += sway * Math.cos(flown * 1.1 + 1);
      this.view.subVectors(this.point, cameraPosition);
      this.across.crossVectors(this.tangent, this.view);
      const length = this.across.length();
      if (length > 1e-6) this.across.multiplyScalar(halfWidth / length);
      else this.across.set(0, halfWidth, 0);

      const vertex = i * 6;
      this.vertices[vertex] = this.point.x + this.across.x;
      this.vertices[vertex + 1] = this.point.y + this.across.y;
      this.vertices[vertex + 2] = this.point.z + this.across.z;
      this.vertices[vertex + 3] = this.point.x - this.across.x;
      this.vertices[vertex + 4] = this.point.y - this.across.y;
      this.vertices[vertex + 5] = this.point.z - this.across.z;

      const fadeIn = THREE.MathUtils.smoothstep(
        Math.min(1, along / headFade),
        0,
        1,
      );
      const alpha = (1 - gone) ** lengthFadePow * speedAlpha * fadeIn;
      this.alphas[i * 2] = alpha;
      this.alphas[i * 2 + 1] = alpha;
      this.air[i * 4] = flown;
      this.air[i * 4 + 1] = gone;
      this.air[i * 4 + 2] = flown;
      this.air[i * 4 + 3] = gone;
    }

    const attributes = this.geometry.attributes;
    if (attributes.position) attributes.position.needsUpdate = true;
    if (attributes.aAlpha) attributes.aAlpha.needsUpdate = true;
    if (attributes.aAir) attributes.aAir.needsUpdate = true;
    this.geometry.setDrawRange(0, (alive - 1) * 6);
    this.mesh.visible = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }

  private sampleIndex(age: number): number {
    return (this.head - age + this.size) % this.size;
  }

  private write(index: number, position: THREE.Vector3): void {
    const offset = index * 3;
    this.positions[offset] = position.x;
    this.positions[offset + 1] = position.y;
    this.positions[offset + 2] = position.z;
    this.ages[index] = 0;
  }

  private read(index: number, out: THREE.Vector3): void {
    const offset = index * 3;
    out.set(
      this.positions[offset] ?? 0,
      this.positions[offset + 1] ?? 0,
      this.positions[offset + 2] ?? 0,
    );
  }

  private createGeometry(): THREE.BufferGeometry {
    const size = this.size;
    const sides = new Float32Array(size * 2);
    for (let i = 0; i < size; i++) {
      sides[i * 2] = 1;
      sides[i * 2 + 1] = -1;
    }
    const index = new Uint16Array((size - 1) * 6);
    for (let i = 0; i < size - 1; i++) {
      const vertex = i * 2;
      index.set(
        [vertex, vertex + 1, vertex + 2, vertex + 2, vertex + 1, vertex + 3],
        i * 6,
      );
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.vertices, 3),
    );
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));
    geometry.setAttribute('aAir', new THREE.BufferAttribute(this.air, 2));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
