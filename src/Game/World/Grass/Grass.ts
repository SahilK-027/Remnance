import * as THREE from 'three';
import { GRASS } from '../../../Config/grass';
import { TERRAIN } from '../../../Config/terrain';
import type {
  GrassChunk,
  GrassParams,
  GrassSetup,
  GrassUniforms,
} from '../../../Types/grass';
import type { FoliageReachConfig } from '../../../Types/quality';
import type { GrassPaint, SeasonGrassConfig } from '../../../Types/seasons';
import type { WindState } from '../../../Types/wind';
import { frameShare } from '../../Utils/smoothing';
import type VillageFloors from '../Villages/VillageFloors';
import GrassBladePass from './GrassBladePass';
import GrassBlades from './GrassBlades';
import GrassMaterial from './GrassMaterial';

function nearFirst(first: { z: number }, second: { z: number }): number {
  return first.z - second.z;
}

export default class Grass {
  private static readonly RENDER_ORDER = -3; // below the -1 sand and snow patches
  private static readonly SPRING_SLOTS = 4;

  private readonly grassMaterial: GrassMaterial;
  private blades: GrassBlades;
  private bladePass: GrassBladePass;
  private readonly frustum: THREE.Frustum;
  private readonly projectionView: THREE.Matrix4;
  private readonly box: THREE.Box3;
  private readonly cameraForward: THREE.Vector3;
  private readonly biasOffset: THREE.Vector2;
  private readonly lastFocus: THREE.Vector2;
  private readonly wrappedX: Float32Array; // up to two wrapped [min, max] intervals
  private readonly wrappedZ: Float32Array;
  private readonly visibleChunks: GrassChunk[];
  private chunkAtStart: Map<number, GrassChunk>;
  private readonly springSlotDistances: Float32Array;
  private readonly springSlotIndices: Int32Array;
  private readonly floors: VillageFloors;
  private readonly distribution: Float32Array; // r, g presence noise, b meadow, a drift per texel
  private shrines: Float32Array; // x, z per shrine
  private springs: Float32Array; // x, z per spring pad and clearing
  private clearings: Float32Array; // x, z where the grass is kept low
  private springPickTimer: number;
  private hasFocus: boolean;
  private aiming: boolean;
  private reach: FoliageReachConfig;

  public readonly params: GrassParams;
  public readonly group: THREE.Group;

  public constructor(setup: GrassSetup) {
    this.params = Grass.defaultParams();
    this.reach = setup.reach;
    this.applyReach();
    this.grassMaterial = new GrassMaterial(setup, this.params);
    this.group = new THREE.Group();
    this.blades = this.createBlades();
    this.bladePass = this.createBladePass();
    this.chunkAtStart = this.mapChunks();
    this.setMesh();

    this.frustum = new THREE.Frustum();
    this.projectionView = new THREE.Matrix4();
    this.box = new THREE.Box3();
    this.cameraForward = new THREE.Vector3();
    this.biasOffset = new THREE.Vector2();
    this.lastFocus = new THREE.Vector2();
    this.wrappedX = new Float32Array(4);
    this.wrappedZ = new Float32Array(4);
    this.visibleChunks = [];
    this.springSlotDistances = new Float32Array(Grass.SPRING_SLOTS);
    this.springSlotIndices = new Int32Array(Grass.SPRING_SLOTS);
    this.distribution = setup.distribution;
    this.floors = setup.floors;
    this.shrines = new Float32Array();
    this.springs = new Float32Array();
    this.clearings = new Float32Array();
    this.springPickTimer = 0;
    this.hasFocus = false;
    this.aiming = false;
  }

  public get material(): THREE.Material {
    return this.grassMaterial.material;
  }

  public get uniforms(): GrassUniforms {
    return this.grassMaterial.uniforms;
  }

  public get bladeCount(): number {
    return this.blades.bladesPerAxis * this.blades.bladesPerAxis;
  }

  public get chunkCount(): number {
    return this.blades.chunks.length;
  }

  public get visibleChunkCount(): number {
    return this.visibleChunks.length;
  }

  public setAiming(aiming: boolean): void {
    this.aiming = aiming;
  }

  public growsAt(x: number, z: number): boolean {
    const { distribution } = this;
    const size = Math.round(Math.sqrt(distribution.length / 4));
    const column = Math.floor((x / TERRAIN.width + 0.5) * size);
    const row = Math.floor((z / TERRAIN.depth + 0.5) * size);
    if (column < 0 || row < 0 || column >= size || row >= size) return false;
    const texel = (row * size + column) * 4;
    const presence =
      (distribution[texel] ?? 0) * 0.7 + (distribution[texel + 1] ?? 0) * 0.3;
    if (presence < this.params.presenceThreshold) return false;
    if (this.floors.covers(x, z)) return false;
    const { shrineRadius, springRadius } = GRASS.clearings;
    return !(
      this.isCleared(this.shrines, shrineRadius, x, z) ||
      this.isCleared(this.springs, springRadius * 0.6, x, z)
    );
  }

  public setShrines(positions: Float32Array): void {
    this.shrines = positions;
    const radius = GRASS.clearings.shrineRadius;
    this.grassMaterial.shrines.forEach((slot, i) => {
      const x = positions[i * 2];
      const z = positions[i * 2 + 1];
      if (x === undefined || z === undefined) slot.set(0, 0, 0, 0);
      else slot.set(x, z, radius, 1);
    });
  }

  public setSprings(positions: Float32Array): void {
    this.springs = new Float32Array([...this.clearings, ...positions]);
    this.springPickTimer = 0;
  }

  public setClearings(positions: Float32Array): void {
    this.clearings = positions;
    this.setSprings(new Float32Array());
  }

  public setReach(reach: FoliageReachConfig): void {
    this.reach = reach;
    this.applyReach();
    this.applyParams();
  }

  public applyParams(): void {
    const params = this.params;
    params.fadeRadius = Math.min(params.fadeRadius, params.tileSize * 0.48);
    params.forwardBias = Math.min(params.forwardBias, params.fadeRadius * 0.6);
    this.grassMaterial.applyParams();
    if (
      Grass.bladesPerAxisFor(params) !== this.blades.bladesPerAxis ||
      params.tileSize !== this.blades.tileSize
    ) {
      this.rebuild();
    }
  }

  public applySeason(grass: SeasonGrassConfig, paint: GrassPaint): void {
    const { params } = this;
    params.colors.dark.setHex(grass.darkColor);
    params.colors.light.setHex(grass.lightColor);
    params.colors.paintDark.setHex(paint.darkColor);
    params.colors.paintLight.setHex(paint.lightColor);
    params.seasonHeight = grass.height;
    params.seasonDry = grass.dry;
    params.seasonTint = grass.tint;
    params.seasonDensity = grass.density;
    params.tipBleach = grass.tipBleach;
    params.driftRusset = grass.driftRusset;
    params.seasonSnow = grass.snow;
    this.grassMaterial.applyParams();
  }

  public resetParams(): void {
    const defaults = Grass.defaultParams();
    const { colors } = this.params;
    Object.assign(this.params, { ...defaults, colors });
    colors.dark.copy(defaults.colors.dark);
    colors.light.copy(defaults.colors.light);
    colors.paintDark.copy(defaults.colors.paintDark);
    colors.paintLight.copy(defaults.colors.paintLight);
    this.applyReach();
    this.applyParams();
  }

  public viewFrom(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    this.updateCenter(focus, camera, delta);
    this.cullChunks(focus, camera);
  }

  public prepareRender(renderer: THREE.WebGLRenderer): void {
    if (!this.group.visible) return;
    this.bladePass.render(renderer, this.visibleChunks);
  }

  public update(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
    wind: WindState,
  ): void {
    const uniforms = this.grassMaterial.uniforms;
    (uniforms.uPlayerPosition?.value as THREE.Vector3).copy(focus);
    this.updateCenter(focus, camera, delta);
    this.updateVelocity(focus, delta);
    this.updateWind(wind);
    this.updateSprings(focus, delta);
    this.cullChunks(focus, camera);
  }

  public destroy(): void {
    this.group.removeFromParent();
    this.blades.destroy();
    this.bladePass.destroy();
    this.grassMaterial.destroy();
  }

  private isCleared(
    spots: Float32Array,
    radius: number,
    x: number,
    z: number,
  ): boolean {
    for (let index = 0; index < spots.length; index += 2) {
      const awayX = (spots[index] ?? 0) - x;
      const awayZ = (spots[index + 1] ?? 0) - z;
      if (awayX * awayX + awayZ * awayZ < radius * radius) return true;
    }
    return false;
  }

  private createBlades(): GrassBlades {
    return new GrassBlades(
      this.grassMaterial.material,
      this.params.tileSize,
      Grass.bladesPerAxisFor(this.params),
    );
  }

  private createBladePass(): GrassBladePass {
    const { uniforms, bladePassMaterial } = this.grassMaterial;
    const pass = new GrassBladePass(
      this.blades.inputs,
      this.blades.bladesPerAxis,
      this.blades.chunks,
      bladePassMaterial,
    );
    pass.outputs.forEach((texture, i) => {
      const name = `uBladeOut${String(i)}`;
      const uniform = uniforms[name];
      if (uniform) uniform.value = texture;
      else uniforms[name] = { value: texture };
    });
    return pass;
  }

  private mapChunks(): Map<number, GrassChunk> {
    return new Map(this.blades.chunks.map((chunk) => [chunk.start, chunk]));
  }

  private rebuild(): void {
    this.blades.destroy();
    this.bladePass.destroy();
    this.visibleChunks.length = 0;
    this.blades = this.createBlades();
    this.bladePass = this.createBladePass();
    this.chunkAtStart = this.mapChunks();
    this.setMesh();
  }

  private setMesh(): void {
    const { mesh } = this.blades;
    mesh.renderOrder = Grass.RENDER_ORDER;
    mesh.customSort = this.sortDraws;
    this.group.add(mesh);
  }

  private readonly sortDraws = (
    list: { start: number; count: number; z: number }[],
  ): void => {
    for (const item of list) {
      const chunk = this.chunkAtStart.get(item.start);
      if (!chunk) continue;
      item.z = chunk.cameraDistanceSq;
      if (!chunk.useLod) continue;
      item.start = chunk.lodStart;
      item.count = chunk.lodCount;
    }
    list.sort(nearFirst);
  };

  private updateCenter(
    focus: THREE.Vector3,
    camera: THREE.Camera,
    delta: number,
  ): void {
    let targetX = 0;
    let targetZ = 0;
    const bias = this.params.forwardBias;
    if (bias > 0) {
      camera.getWorldDirection(this.cameraForward);
      const length = Math.hypot(this.cameraForward.x, this.cameraForward.z);
      if (length > 1e-4) {
        const scale = this.aiming ? GRASS.aimBiasScale : 1;
        targetX = (this.cameraForward.x / length) * bias * scale;
        targetZ = (this.cameraForward.z / length) * bias * scale;
      }
    }
    const share = this.aiming
      ? 1 - Math.exp(-delta / GRASS.aimBiasTime)
      : frameShare(GRASS.forwardBiasSmoothing, delta);
    this.biasOffset.x += (targetX - this.biasOffset.x) * share;
    this.biasOffset.y += (targetZ - this.biasOffset.y) * share;
    (this.grassMaterial.uniforms.uGrassCenter?.value as THREE.Vector2).set(
      focus.x + this.biasOffset.x,
      focus.z + this.biasOffset.y,
    );
  }

  private updateVelocity(focus: THREE.Vector3, delta: number): void {
    if (this.hasFocus && delta > 0) {
      const velocity = this.grassMaterial.uniforms.uPlayerVelocity
        ?.value as THREE.Vector2;
      const share = frameShare(this.params.velocitySmoothing, delta);
      const rawX = (focus.x - this.lastFocus.x) / delta;
      const rawZ = (focus.z - this.lastFocus.y) / delta;
      velocity.x += (rawX - velocity.x) * share;
      velocity.y += (rawZ - velocity.y) * share;
    }
    this.lastFocus.set(focus.x, focus.z);
    this.hasFocus = true;
  }

  private updateWind(wind: WindState): void {
    const uniforms = this.grassMaterial.uniforms;
    const { speedScale, amplitudeMin, amplitudePerSpeed } = GRASS.wind;
    const phase = uniforms.uWindPhase;
    if (phase) phase.value = wind.phase * speedScale;
    const amplitude = uniforms.uWindAmplitude;
    if (amplitude)
      amplitude.value = amplitudeMin + wind.speed * amplitudePerSpeed;
    (uniforms.uWindScroll?.value as THREE.Vector2)
      .copy(wind.scroll)
      .multiplyScalar(speedScale);
    (uniforms.uWindDirection?.value as THREE.Vector2).copy(wind.direction);
  }

  private updateSprings(focus: THREE.Vector3, delta: number): void {
    this.springPickTimer -= delta;
    if (this.springPickTimer > 0) return;
    this.springPickTimer = GRASS.clearings.springPickInterval;

    const distances = this.springSlotDistances;
    const indices = this.springSlotIndices;
    distances.fill(Infinity);
    indices.fill(-1);
    const springs = this.springs;
    for (let spring = 0; spring < springs.length / 2; spring++) {
      const dx = (springs[spring * 2] ?? 0) - focus.x;
      const dz = (springs[spring * 2 + 1] ?? 0) - focus.z;
      const distance = dx * dx + dz * dz;
      let slot = Grass.SPRING_SLOTS - 1;
      if (distance >= (distances[slot] ?? 0)) continue;
      while (slot > 0 && distance < (distances[slot - 1] ?? 0)) {
        distances[slot] = distances[slot - 1] ?? 0;
        indices[slot] = indices[slot - 1] ?? -1;
        slot--;
      }
      distances[slot] = distance;
      indices[slot] = spring;
    }

    const radius = GRASS.clearings.springRadius;
    this.grassMaterial.springs.forEach((uniform, slot) => {
      const spring = indices[slot] ?? -1;
      if (spring < 0) uniform.set(0, 0, 0, 0);
      else
        uniform.set(
          springs[spring * 2] ?? 0,
          springs[spring * 2 + 1] ?? 0,
          radius,
          1,
        );
    });
  }

  private cullChunks(focus: THREE.Vector3, camera: THREE.Camera): void {
    camera.updateMatrixWorld();
    this.projectionView
      .copy(camera.matrixWorld)
      .invert()
      .premultiply(camera.projectionMatrix);
    this.frustum.setFromProjectionMatrix(this.projectionView);

    const center = this.grassMaterial.uniforms.uGrassCenter
      ?.value as THREE.Vector2;
    const tileSize = this.blades.tileSize;
    const reach = this.params.fadeRadius + GRASS.cullRadiusMargin;
    const reachSq = reach * reach;
    const lodSq = this.params.lodDistance * this.params.lodDistance;
    const margin = GRASS.cullMargin;
    const low = focus.y - GRASS.cullHeight;
    const high = focus.y + GRASS.cullHeight;
    const cameraX = camera.matrixWorld.elements[12];
    const cameraZ = camera.matrixWorld.elements[14];
    const visible = this.visibleChunks;
    visible.length = 0;

    for (const chunk of this.blades.chunks) {
      const { bounds } = chunk;
      const countX = Grass.wrapIntervals(
        bounds.minX,
        bounds.maxX,
        center.x,
        tileSize,
        this.wrappedX,
      );
      const countZ = Grass.wrapIntervals(
        bounds.minZ,
        bounds.maxZ,
        center.y,
        tileSize,
        this.wrappedZ,
      );
      let inView = false;
      for (let i = 0; i < countX && !inView; i++) {
        const x0 = this.wrappedX[i * 2] ?? 0;
        const x1 = this.wrappedX[i * 2 + 1] ?? 0;
        const dx = Math.max(x0 - center.x, 0, center.x - x1);
        for (let j = 0; j < countZ && !inView; j++) {
          const z0 = this.wrappedZ[j * 2] ?? 0;
          const z1 = this.wrappedZ[j * 2 + 1] ?? 0;
          const dz = Math.max(z0 - center.y, 0, center.y - z1);
          if (dx * dx + dz * dz > reachSq) continue;
          this.box.min.set(x0 - margin, low, z0 - margin);
          this.box.max.set(x1 + margin, high, z1 + margin);
          if (!this.frustum.intersectsBox(this.box)) continue;
          inView = true;
          const nearX = Math.max(x0 - cameraX, 0, cameraX - x1);
          const nearZ = Math.max(z0 - cameraZ, 0, cameraZ - z1);
          chunk.cameraDistanceSq = nearX * nearX + nearZ * nearZ;
        }
      }
      this.blades.mesh.setVisibleAt(chunk.instance, inView);
      if (!inView) continue;
      chunk.useLod = chunk.cameraDistanceSq > lodSq;
      let k = visible.length;
      visible.push(chunk);
      while (
        k > 0 &&
        (visible[k - 1]?.cameraDistanceSq ?? 0) > chunk.cameraDistanceSq
      ) {
        visible[k] = visible[k - 1] ?? chunk;
        k--;
      }
      visible[k] = chunk;
    }
  }

  private applyReach(): void {
    const { params, reach } = this;
    params.tileSize = GRASS.tileSize * reach.tileScale;
    params.fadeRadius = reach.reach;
    params.lodDistance = reach.lodDistance;
    params.forwardBias = GRASS.forwardBias;
  }

  private static wrapIntervals(
    min: number,
    max: number,
    center: number,
    size: number,
    out: Float32Array,
  ): number {
    const half = size * 0.5;
    const first = Math.floor((min - center + half) / size);
    const last = Math.floor((max - center + half) / size);
    if (first === last) {
      out[0] = min - first * size;
      out[1] = max - first * size;
      return 1;
    }
    const seam = last * size - half + center;
    out[0] = min - first * size;
    out[1] = seam - first * size;
    out[2] = seam - last * size;
    out[3] = max - last * size;
    return 2;
  }

  private static bladesPerAxisFor(params: GrassParams): number {
    const perMetre = Math.sqrt(params.density) / GrassBlades.configSpacing();
    return Math.min(
      GRASS.maxBladesPerAxis,
      Math.round(params.tileSize * perMetre),
    );
  }

  private static defaultParams(): GrassParams {
    const { colors, season, presence, wind, push } = GRASS;
    const fadeRadius = Math.min(GRASS.fadeRadius, GRASS.tileSize * 0.48);
    return {
      tileSize: GRASS.tileSize,
      density: 1,
      fadeRadius,
      lodDistance: GRASS.lodDistance,
      forwardBias: Math.min(GRASS.forwardBias, fadeRadius * 0.6),
      colors: {
        dark: new THREE.Color(colors.dark),
        light: new THREE.Color(colors.light),
        paintDark: new THREE.Color(colors.paintDark),
        paintLight: new THREE.Color(colors.paintLight),
      },
      height: GRASS.blade.height,
      presenceThreshold: presence.threshold,
      presenceSoftness: presence.softness,
      seasonHeight: season.height,
      seasonDry: season.dry,
      seasonTint: season.tint,
      seasonDensity: season.density,
      tipBleach: season.tipBleach,
      driftRusset: season.driftRusset,
      seasonSnow: 0,
      lean: GRASS.meadow.lean,
      windWaveStrength: wind.waveStrength,
      windBaseStrength: wind.baseStrength,
      pushRadius: push.radius,
      pushStrength: push.strength,
      velocitySmoothing: push.velocitySmoothing,
      useForestCover: GRASS.useForestCover,
    };
  }
}
