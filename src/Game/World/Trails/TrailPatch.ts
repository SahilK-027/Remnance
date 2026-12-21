import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import type { Footprint, TrailPatchSetup } from '../../../Types/trails';
import { stampHoof } from './hoofStamp';
import { stampPaw } from './pawStamp';

export default class TrailPatch {
  private static readonly FLAT = 128; // trail texel value for undisturbed ground
  private static readonly RECENTER_STEP = 3; // m, the trail region moves on this lattice so restamps stay rare
  private static readonly TELEPORT_DISTANCE = 5; // m, a jump longer than this prints nothing
  private static readonly SPENT_STRENGTH = 0.02; // prints below this are not restamped
  private static readonly REACH_MARGIN = 1.15;

  private readonly config: TrailPatchSetup['config'];
  private readonly accepts: TrailPatchSetup['accepts'];
  private readonly footprints: Footprint[];
  private readonly data: Uint8Array;
  private readonly texelSize: number; // m per trail texel
  private readonly vertexStep: number; // m, the mesh snaps to this lattice so the surface never crawls
  private readonly recenterStep: number;
  private readonly lastStep: THREE.Vector2;
  private readonly center: THREE.Vector2;
  private readonly minStepSq: number;
  private head: number;
  private nextFootIsLeft: boolean;
  private hasCenter: boolean;
  private fadeRow: number;
  private sweepMaxDeviation: number;
  private active: boolean; // any texel off flat

  public readonly params: { fadeDuration: number };
  public readonly texture: THREE.DataTexture;
  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.Material>;

  public constructor(setup: TrailPatchSetup) {
    const { config } = setup;
    this.config = config;
    this.accepts = setup.accepts;
    this.footprints = Array.from({ length: config.maxFootprints }, () => ({
      x: 0,
      z: 0,
      heading: 0,
      strength: 0,
      shape: 'boot',
      length: 0,
      width: 0,
      gait: 0,
    }));
    const resolution = config.trailResolution;
    this.data = new Uint8Array(resolution * resolution).fill(TrailPatch.FLAT);
    this.texelSize = config.patchSize / resolution;
    this.vertexStep = config.patchSize / config.segments;
    this.recenterStep = Math.max(
      this.vertexStep,
      Math.round(TrailPatch.RECENTER_STEP / this.vertexStep) * this.vertexStep,
    );
    this.lastStep = new THREE.Vector2(Infinity, Infinity);
    this.center = new THREE.Vector2();
    this.minStepSq = config.stepDistance * config.stepDistance;
    this.head = 0;
    this.nextFootIsLeft = true;
    this.hasCenter = false;
    this.fadeRow = 0;
    this.sweepMaxDeviation = 0;
    this.active = false;
    this.params = { fadeDuration: config.fadeDuration };
    this.texture = this.createTexture();
    this.setUniforms(setup.uniforms);
    this.mesh = this.createMesh(setup.material);
  }

  public get isActive(): boolean {
    return this.active;
  }

  public walk(x: number, z: number): void {
    const dx = x - this.lastStep.x;
    const dz = z - this.lastStep.y;
    const distanceSq = dx * dx + dz * dz;
    if (distanceSq < this.minStepSq) return;
    this.lastStep.set(x, z);
    const teleport = TrailPatch.TELEPORT_DISTANCE;
    if (distanceSq > teleport * teleport) return;
    this.addBoot(x, z, Math.atan2(dz, dx));
  }

  public addPaw(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    gait: number,
    depth: number,
  ): void {
    if (!this.accepts(x, z)) return;
    const footprint = this.push(x, z, heading, depth);
    if (!footprint) return;
    footprint.shape = 'paw';
    footprint.length = length;
    footprint.width = width;
    footprint.gait = gait;
    this.stamp(footprint);
  }

  public addHoof(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    depth: number,
  ): void {
    if (!this.accepts(x, z)) return;
    const footprint = this.push(x, z, heading, depth);
    if (!footprint) return;
    footprint.shape = 'hoof';
    footprint.length = length;
    footprint.width = width;
    this.stamp(footprint);
  }

  public holdStep(x: number, z: number): void {
    this.lastStep.set(x, z);
  }

  public forgetStep(): void {
    this.lastStep.set(Infinity, Infinity);
  }

  public follow(x: number, z: number): void {
    const vertexStep = this.vertexStep;
    this.mesh.position.set(
      Math.round(x / vertexStep) * vertexStep,
      0,
      Math.round(z / vertexStep) * vertexStep,
    );
    const step = this.recenterStep;
    const centerX = Math.round(x / step) * step;
    const centerZ = Math.round(z / step) * step;
    if (
      this.hasCenter &&
      centerX === this.center.x &&
      centerZ === this.center.y
    ) {
      return;
    }
    this.center.set(centerX, centerZ);
    this.hasCenter = true;
    if (this.active) this.restampAll();
  }

  public fade(delta: number): void {
    if (!this.active) return;
    const resolution = this.config.trailResolution;
    const interval = this.config.fadeTickInterval;
    const rows = Math.max(1, Math.ceil((resolution * delta) / interval));
    const keep = 1 - interval / this.params.fadeDuration;
    const data = this.data;
    const flat = TrailPatch.FLAT;
    const rowEnd = Math.min(resolution, this.fadeRow + rows);
    for (let i = this.fadeRow * resolution; i < rowEnd * resolution; i++) {
      const deviation = (data[i] ?? flat) - flat;
      if (deviation === 0) continue;
      const size = Math.abs(deviation);
      const relaxed = Math.max(
        0,
        size - Math.max(1, Math.round(size * (1 - keep))),
      );
      data[i] = flat + Math.sign(deviation) * relaxed;
      if (relaxed > this.sweepMaxDeviation) this.sweepMaxDeviation = relaxed;
    }
    this.fadeRow = rowEnd;
    if (this.fadeRow < resolution) return;
    this.fadeRow = 0;
    for (const footprint of this.footprints) footprint.strength *= keep;
    this.active = this.sweepMaxDeviation > 0;
    this.sweepMaxDeviation = 0;
    this.texture.needsUpdate = true;
  }

  public clear(): void {
    this.data.fill(TrailPatch.FLAT);
    this.texture.needsUpdate = true;
    this.active = false;
    this.fadeRow = 0;
    this.sweepMaxDeviation = 0;
    for (const footprint of this.footprints) footprint.strength = 0;
  }

  public setVisible(visible: boolean): void {
    this.mesh.geometry.setDrawRange(0, visible ? Infinity : 0);
  }

  public applyDefaults(): void {
    this.params.fadeDuration = this.config.fadeDuration;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.texture.dispose();
  }

  private addBoot(x: number, z: number, heading: number): void {
    const side = this.nextFootIsLeft ? -1 : 1;
    this.nextFootIsLeft = !this.nextFootIsLeft;
    const offset = this.config.footOffset * side;
    const footX = x + Math.cos(heading + Math.PI / 2) * offset;
    const footZ = z + Math.sin(heading + Math.PI / 2) * offset;
    if (!this.accepts(footX, footZ)) return;
    const footprint = this.push(footX, footZ, heading, 1);
    if (footprint) this.stamp(footprint);
  }

  private push(
    x: number,
    z: number,
    heading: number,
    strength: number,
  ): Footprint | null {
    const footprint = this.footprints[this.head];
    if (!footprint) return null;
    footprint.x = x;
    footprint.z = z;
    footprint.heading = heading;
    footprint.strength = strength;
    footprint.shape = 'boot';
    this.head = (this.head + 1) % this.footprints.length;
    this.texture.needsUpdate = true;
    this.active = true;
    return footprint;
  }

  private stamp(footprint: Footprint): void {
    const { trailResolution: resolution, patchSize, rimWidth } = this.config;
    if (footprint.shape !== 'boot') {
      const stamp = footprint.shape === 'paw' ? stampPaw : stampHoof;
      stamp(
        this.data,
        resolution,
        this.center.x,
        this.center.y,
        patchSize / 2,
        this.texelSize,
        footprint,
        this.config.rimStrength,
      );
      return;
    }
    const { footprintLength: length, footprintWidth: width } = this.config;
    const half = patchSize / 2;
    const texel = this.texelSize;
    const originX = this.center.x - half;
    const originZ = this.center.y - half;
    const reach = (length + rimWidth * length) * TrailPatch.REACH_MARGIN;
    const minX = Math.max(
      0,
      Math.floor((footprint.x - reach - originX) / texel),
    );
    const maxX = Math.min(
      resolution - 1,
      Math.ceil((footprint.x + reach - originX) / texel),
    );
    const minZ = Math.max(
      0,
      Math.floor((footprint.z - reach - originZ) / texel),
    );
    const maxZ = Math.min(
      resolution - 1,
      Math.ceil((footprint.z + reach - originZ) / texel),
    );
    if (minX > maxX || minZ > maxZ) return;

    const cos = Math.cos(-footprint.heading);
    const sin = Math.sin(-footprint.heading);
    const scale = footprint.strength * 127;
    const rimStrength = this.config.rimStrength;
    const flat = TrailPatch.FLAT;
    const data = this.data;
    for (let row = minZ; row <= maxZ; row++) {
      const offsetZ = originZ + (row + 0.5) * texel - footprint.z;
      for (let col = minX; col <= maxX; col++) {
        const offsetX = originX + (col + 0.5) * texel - footprint.x;
        const along = offsetX * cos - offsetZ * sin;
        const across = offsetX * sin + offsetZ * cos;
        const sole = Math.hypot(
          (along - length * 0.35) / (length * 0.62),
          across / width,
        );
        const heel = Math.hypot(
          (along + length * 0.55) / (length * 0.42),
          across / (width * 0.85),
        );
        const edge = Math.min(sole, heel);
        let value: number;
        if (edge < 1) {
          const inside = 1 - edge;
          value = inside * inside * (3 - 2 * inside);
        } else if (edge < 1 + rimWidth) {
          const ring = (edge - 1) / rimWidth;
          value = -(1 - ring) * ring * 4 * rimStrength;
        } else {
          continue;
        }
        const index = row * resolution + col;
        const current = (data[index] ?? flat) - flat;
        const next = value * scale;
        const deepest =
          current > 0 || next > 0
            ? Math.max(current, next)
            : Math.min(current, next);
        data[index] = THREE.MathUtils.clamp(flat + deepest, 0, 255);
      }
    }
  }

  private restampAll(): void {
    this.data.fill(TrailPatch.FLAT);
    let any = false;
    for (const footprint of this.footprints) {
      if (footprint.strength <= TrailPatch.SPENT_STRENGTH) continue;
      this.stamp(footprint);
      any = true;
    }
    this.active = any;
    this.texture.needsUpdate = true;
  }

  private createTexture(): THREE.DataTexture {
    const resolution = this.config.trailResolution;
    const texture = new THREE.DataTexture(
      this.data,
      resolution,
      resolution,
      THREE.RedFormat,
      THREE.UnsignedByteType,
    );
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }

  private setUniforms(uniforms: Record<string, THREE.IUniform>): void {
    const { patchSize, footprintDepth, rimHeight, normalStrength } =
      this.config;
    Object.assign(uniforms, {
      uTrailMap: { value: this.texture },
      uTrailCenter: { value: this.center },
      uTrailHalf: { value: patchSize / 2 },
      uTrailTexel: { value: this.texelSize },
      uFootDepth: { value: footprintDepth },
      uRimHeight: { value: rimHeight },
      uNormalPush: { value: normalStrength },
      uWaterLevel: { value: WATER.level },
      uDebugPatch: { value: 0 },
    });
  }

  private createMesh(
    material: THREE.Material,
  ): THREE.Mesh<THREE.PlaneGeometry, THREE.Material> {
    const { patchSize, segments } = this.config;
    const geometry = new THREE.PlaneGeometry(
      patchSize,
      patchSize,
      segments,
      segments,
    );
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return mesh;
  }
}
