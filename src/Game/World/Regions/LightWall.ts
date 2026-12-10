import * as THREE from 'three';
import { LAYERS } from '../../../Config/layers';
import { REGIONS } from '../../../Config/regions';
import { WATER } from '../../../Config/water';
import fragmentShader from '../../../Shaders/Regions/wall.frag';
import vertexShader from '../../../Shaders/Regions/wall.vert';
import type {
  LightWallParams,
  LightWallUniforms,
} from '../../../Types/regions';
import type Regions from '../../Sim/Regions/Regions';
import PointGrid from '../Placement/PointGrid';

export default class LightWall {
  private static readonly SEGMENT_FIELDS = 6; // x1, z1, x2, z2, u0, u1
  private static readonly VERTICES = 6; // two triangles per segment
  private static readonly ENDPOINT_SNAP = 4; // endpoint keys round to 1/4 m
  private static readonly GRID_CELL = 16; // m
  private static readonly RIPPLE_SPEED = 9; // m/s a hit ring spreads, matches wall.frag
  private static readonly FLASH_RADIUS = 1.4; // m, matches wall.frag
  private static readonly IDLE_HIT = -100; // hit slot time that never shows

  private readonly segments: Float32Array; // SEGMENT_FIELDS per chained segment
  private readonly segmentPairs: Uint8Array; // segment pair index per chained segment
  private readonly grid: PointGrid; // segment midpoints
  private readonly stamps: Uint32Array; // window pass that last took each segment
  private readonly removedPairs: Set<number>;
  private readonly positions: Float32Array;
  private readonly arcs: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: LightWallUniforms;
  private readonly mirrorMaterial: THREE.ShaderMaterial; // dimmed low glow, drawn only by the water reflection
  private readonly hits: THREE.Vector4[];
  private readonly baseColor: THREE.Color;
  private readonly hotColor: THREE.Color;
  private readonly scratchHsl: { h: number; s: number; l: number };
  private hitSlot: number;
  private stamp: number;
  private filled: number; // vertices written
  private lastX: number;
  private lastZ: number;
  private lastY: number;
  private readonly nearestPoint: THREE.Vector3; // closest standing wall point to the focus
  private nearestSquared: number; // m², Infinity with no wall in the window
  private activeHits: number;
  private dirty: boolean;

  public readonly params: LightWallParams;
  public readonly mesh: THREE.Mesh;
  public readonly mirror: THREE.Mesh;

  public constructor(regions: Regions, openPairs: ReadonlySet<string>) {
    const chained = LightWall.chain(regions);
    this.segments = chained.segments;
    this.segmentPairs = chained.pairs;
    this.grid = new PointGrid(this.midpoints(), LightWall.GRID_CELL);
    this.stamps = new Uint32Array(this.segmentPairs.length);
    this.removedPairs = new Set(
      regions.pairs.flatMap((pair, index) =>
        openPairs.has(pair.key) ? [index] : [],
      ),
    );
    this.params = LightWall.defaultParams();
    this.hits = Array.from(
      { length: REGIONS.wall.hitSlots },
      () => new THREE.Vector4(0, 0, 0, LightWall.IDLE_HIT),
    );
    this.baseColor = new THREE.Color(REGIONS.wall.color);
    this.hotColor = new THREE.Color(REGIONS.wall.colorHot);
    this.scratchHsl = { h: 0, s: 0, l: 0 };
    this.hitSlot = 0;
    this.stamp = 0;
    this.filled = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.nearestPoint = new THREE.Vector3();
    this.nearestSquared = Infinity;
    this.lastZ = 0;
    this.activeHits = 0;
    this.dirty = true;

    const vertexCount = this.segmentPairs.length * LightWall.VERTICES;
    this.positions = new Float32Array(vertexCount * 3);
    this.arcs = new Float32Array(vertexCount);
    this.geometry = this.createGeometry();
    this.uniforms = this.createUniforms();
    this.material = this.createMaterial(this.uniforms);
    this.mirrorMaterial = this.createMaterial({
      ...this.uniforms,
      uStrength: { value: REGIONS.wall.mirrorStrength },
      uGlowHeight: { value: WATER.level + REGIONS.wall.mirrorHeight },
    });
    this.mesh = this.createMesh(this.material);
    this.mirror = this.createMesh(this.mirrorMaterial);
    this.mirror.layers.set(LAYERS.reflection);
  }

  public get nearest(): THREE.Vector3 | null {
    return this.nearestSquared < Infinity ? this.nearestPoint : null;
  }

  public get drawnSegments(): number {
    return this.filled / LightWall.VERTICES;
  }

  public removePair(pairIndex: number): void {
    this.removedPairs.add(pairIndex);
    this.dirty = true;
  }

  public impact(point: THREE.Vector3): void {
    const slot = this.hits[this.hitSlot];
    if (!slot) return;
    slot.set(point.x, point.y, point.z, this.uniforms.uTime.value);
    this.hitSlot = (this.hitSlot + 1) % this.hits.length;
    this.dirty = true;
  }

  public setFrontier(region: number, isStart: boolean): void {
    const color = REGIONS.shrineColors[region];
    if (isStart || color === undefined) {
      this.baseColor.set(REGIONS.wall.color);
      this.hotColor.set(REGIONS.wall.colorHot);
      return;
    }
    const hsl = this.scratchHsl;
    new THREE.Color(color).getHSL(hsl);
    this.baseColor.setHSL(hsl.h, 1, 0.6);
    this.hotColor.setHSL(hsl.h, 0.65, 0.46);
  }

  public applyParams(): void {
    const { uniforms } = this;
    const { fadeNear, fadeFar, gridScale, scrollSpeed, revealAll } =
      this.params;
    uniforms.uFadeNear.value = fadeNear;
    uniforms.uFadeFar.value = fadeFar;
    uniforms.uGridScale.value = gridScale;
    uniforms.uScrollSpeed.value = scrollSpeed;
    uniforms.uRevealAll.value = revealAll ? 1 : 0;
    this.dirty = true;
  }

  public resetParams(): void {
    Object.assign(this.params, LightWall.defaultParams());
    this.applyParams();
  }

  public update(focus: THREE.Vector3, delta: number): void {
    const { uniforms } = this;
    uniforms.uTime.value += delta;
    uniforms.uFocus.value.copy(focus);

    const activeHits = this.countActiveHits();
    if (activeHits !== this.activeHits) this.dirty = true;
    this.activeHits = activeHits;

    const dx = focus.x - this.lastX;
    const dz = focus.z - this.lastZ;
    const { minMove } = REGIONS.wall;
    if (!this.dirty && dx * dx + dz * dz < minMove * minMove) return;
    this.lastX = focus.x;
    this.lastY = focus.y;
    this.lastZ = focus.z;
    this.dirty = false;
    this.fillWindow(focus.x, focus.z);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mirrorMaterial.dispose();
    this.mesh.removeFromParent();
    this.mirror.removeFromParent();
  }

  private countActiveHits(): number {
    const time = this.uniforms.uTime.value;
    let active = 0;
    for (const hit of this.hits) {
      if (time - hit.w <= REGIONS.wall.hitLife) active++;
    }
    return active;
  }

  private fillWindow(x: number, z: number): void {
    this.stamp++;
    this.filled = 0;
    this.nearestSquared = Infinity;
    if (this.params.revealAll) {
      for (let i = 0; i < this.segmentPairs.length; i++) this.take(i);
    } else {
      const { fadeFar } = this.params;
      this.grid.forEachNear(
        x,
        z,
        fadeFar + REGIONS.wall.windowMargin,
        this.take,
      );
      const time = this.uniforms.uTime.value;
      const reach =
        REGIONS.wall.hitLife * LightWall.RIPPLE_SPEED +
        LightWall.FLASH_RADIUS +
        REGIONS.wall.windowMargin;
      for (const hit of this.hits) {
        if (time - hit.w > REGIONS.wall.hitLife) continue;
        this.grid.forEachNear(hit.x, hit.z, reach, this.take);
      }
    }
    this.geometry.setDrawRange(0, this.filled);
    const position = this.geometry.getAttribute('position');
    const arc = this.geometry.getAttribute('aU');
    position.needsUpdate = true;
    arc.needsUpdate = true;
  }

  private readonly take = (segment: number): void => {
    if (this.stamps[segment] === this.stamp) return;
    this.stamps[segment] = this.stamp;
    if (this.removedPairs.has(this.segmentPairs[segment] ?? 0)) return;

    const { top, bottom } = REGIONS.wall;
    const offset = segment * LightWall.SEGMENT_FIELDS;
    const x1 = this.segments[offset] ?? 0;
    const z1 = this.segments[offset + 1] ?? 0;
    const x2 = this.segments[offset + 2] ?? 0;
    const z2 = this.segments[offset + 3] ?? 0;
    const u0 = this.segments[offset + 4] ?? 0;
    const u1 = this.segments[offset + 5] ?? 0;
    this.measure(x1, z1, x2, z2);
    this.push(x1, bottom, z1, u0);
    this.push(x2, bottom, z2, u1);
    this.push(x2, top, z2, u1);
    this.push(x1, bottom, z1, u0);
    this.push(x2, top, z2, u1);
    this.push(x1, top, z1, u0);
  };

  private measure(x1: number, z1: number, x2: number, z2: number): void {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const lengthSquared = dx * dx + dz * dz;
    const along =
      lengthSquared > 0
        ? THREE.MathUtils.clamp(
            ((this.lastX - x1) * dx + (this.lastZ - z1) * dz) / lengthSquared,
            0,
            1,
          )
        : 0;
    const x = x1 + dx * along;
    const z = z1 + dz * along;
    const squared = (x - this.lastX) ** 2 + (z - this.lastZ) ** 2;
    if (squared >= this.nearestSquared) return;
    this.nearestSquared = squared;
    this.nearestPoint.set(x, this.lastY, z);
  }

  private push(x: number, y: number, z: number, u: number): void {
    const vertex = this.filled;
    this.positions[vertex * 3] = x;
    this.positions[vertex * 3 + 1] = y;
    this.positions[vertex * 3 + 2] = z;
    this.arcs[vertex] = u;
    this.filled++;
  }

  private midpoints(): Float32Array {
    const count = this.segmentPairs.length;
    const points = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      const offset = i * LightWall.SEGMENT_FIELDS;
      points[i * 2] =
        ((this.segments[offset] ?? 0) + (this.segments[offset + 2] ?? 0)) / 2;
      points[i * 2 + 1] =
        ((this.segments[offset + 1] ?? 0) + (this.segments[offset + 3] ?? 0)) /
        2;
    }
    return points;
  }

  private createGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(this.positions, 3);
    const arc = new THREE.BufferAttribute(this.arcs, 1);
    position.setUsage(THREE.DynamicDrawUsage);
    arc.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', position);
    geometry.setAttribute('aU', arc);
    geometry.setDrawRange(0, 0);
    return geometry;
  }

  private createMesh(material: THREE.ShaderMaterial): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.renderOrder = REGIONS.wall.renderOrder;
    mesh.frustumCulled = false;
    return mesh;
  }

  private createMaterial(uniforms: LightWallUniforms): THREE.ShaderMaterial {
    const { wall } = REGIONS;
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { HIT_SLOTS: wall.hitSlots },
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms,
    });
  }

  private createUniforms(): LightWallUniforms {
    const { wall } = REGIONS;
    return {
      uTime: { value: 0 },
      uFocus: { value: new THREE.Vector3() },
      uColor: { value: this.baseColor },
      uColorHot: { value: this.hotColor },
      uFadeNear: { value: this.params.fadeNear },
      uFadeFar: { value: this.params.fadeFar },
      uGridScale: { value: this.params.gridScale },
      uScrollSpeed: { value: this.params.scrollSpeed },
      uTop: { value: wall.top },
      uWaterSink: { value: WATER.level - wall.waterSink },
      uRevealAll: { value: 0 },
      uHitLife: { value: wall.hitLife },
      uHits: { value: this.hits },
      uStrength: { value: 1 },
      uGlowHeight: { value: wall.top },
    };
  }

  private static defaultParams(): LightWallParams {
    const { fadeNear, fadeFar, gridScale, scrollSpeed } = REGIONS.wall;
    return { fadeNear, fadeFar, gridScale, scrollSpeed, revealAll: false };
  }

  private static chain(regions: Regions): {
    segments: Float32Array;
    pairs: Uint8Array;
  } {
    const { ends, pairs, count } = regions.segments;
    const groups = new Map<number, number[]>();
    for (let i = 0; i < count; i++) {
      const pair = pairs[i] ?? REGIONS.mixedPair;
      const group = groups.get(pair) ?? [];
      group.push(i);
      groups.set(pair, group);
    }

    const out: number[] = [];
    const outPairs: number[] = [];
    const snap = LightWall.ENDPOINT_SNAP;
    const key = (x: number, z: number): string =>
      `${String(Math.round(x * snap))},${String(Math.round(z * snap))}`;
    for (const [pair, members] of groups) {
      const at = new Map<string, number[]>();
      members.forEach((segment, local) => {
        const offset = segment * 4;
        for (const endKey of [
          key(ends[offset] ?? 0, ends[offset + 1] ?? 0),
          key(ends[offset + 2] ?? 0, ends[offset + 3] ?? 0),
        ]) {
          const list = at.get(endKey) ?? [];
          list.push(local);
          at.set(endKey, list);
        }
      });
      const used = new Uint8Array(members.length);
      for (let start = 0; start < members.length; start++) {
        if (used[start]) continue;
        let arc = 0;
        let current = start;
        const first = (members[start] ?? 0) * 4;
        let px = ends[first] ?? 0;
        let pz = ends[first + 1] ?? 0;
        while (current !== -1 && !used[current]) {
          used[current] = 1;
          const offset = (members[current] ?? 0) * 4;
          const ax = ends[offset] ?? 0;
          const az = ends[offset + 1] ?? 0;
          const bx = ends[offset + 2] ?? 0;
          const bz = ends[offset + 3] ?? 0;
          const flip = key(ax, az) !== key(px, pz);
          const x1 = flip ? bx : ax;
          const z1 = flip ? bz : az;
          const x2 = flip ? ax : bx;
          const z2 = flip ? az : bz;
          const length = Math.hypot(x2 - x1, z2 - z1);
          out.push(x1, z1, x2, z2, arc, arc + length);
          outPairs.push(pair);
          arc += length;
          px = x2;
          pz = z2;
          const next = (at.get(key(px, pz)) ?? []).filter(
            (local) => !used[local],
          );
          current = next.length === 1 ? (next[0] ?? -1) : -1;
        }
      }
    }
    return {
      segments: Float32Array.from(out),
      pairs: Uint8Array.from(outPairs),
    };
  }
}
