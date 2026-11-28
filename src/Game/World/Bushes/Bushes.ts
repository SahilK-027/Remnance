import * as THREE from 'three';
import { BUSHES } from '../../../Config/bushes';
import { BUSH_FIELD, LEAF_FIELD } from '../../../Config/placement';
import type { BushesParams, BushesSetup } from '../../../Types/bushes';
import type { PlacementSet } from '../../../Types/placement';
import PointGrid from '../Placement/PointGrid';
import BushLeafMaterial from './BushLeafMaterial';

export default class Bushes {
  private static readonly LEAVES_PER_ROW = 512; // leaf texture is 1024 texels wide, two per leaf
  private static readonly TEXELS_PER_LEAF = 2;
  private static readonly CHANNELS = 4;
  private static readonly LONG_AGO = -1000; // s, spawn stamp for clusters that never grow in

  private readonly centers: Float32Array; // x, z per cluster
  private readonly leafStart: Uint32Array; // first leaf of each cluster, plus one end
  private readonly grid: PointGrid;
  private readonly loaded: Uint8Array;
  private readonly loadedClusters: number[];
  private readonly spawnTimes: Float32Array; // s on the grow clock, per cluster
  private readonly lastFocus: THREE.Vector2;
  private readonly leafTexture: THREE.DataTexture;
  private readonly leafIndices: THREE.InstancedBufferAttribute; // leaf drawn by each slot
  private readonly leafSpawnTimes: THREE.InstancedBufferAttribute; // grow-in stamp of each slot
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly leafMaterial: BushLeafMaterial;
  private warm: boolean; // false until the first streaming pass, which skips the grow-in

  public readonly params: BushesParams;
  public readonly mesh: THREE.Mesh;

  public constructor(setup: BushesSetup) {
    const { placement, clusters, leaves, ...textures } = setup;
    const leafRows = leaves.types[0] ?? new Float32Array();
    const leafCount = leafRows.length / leaves.fieldCount;

    this.params = Bushes.defaultParams();
    this.centers = clusters.types[0] ?? new Float32Array();
    this.leafStart = Bushes.findLeafStarts(
      placement,
      this.centers.length / 2,
      leafCount,
    );
    this.grid = new PointGrid(this.centers, BUSHES.gridCellSize);
    this.loaded = new Uint8Array(this.centers.length / 2);
    this.loadedClusters = [];
    this.spawnTimes = new Float32Array(this.centers.length / 2);
    this.lastFocus = new THREE.Vector2(Infinity, Infinity);
    this.leafTexture = Bushes.createLeafTexture(leafRows, leaves.fieldCount);
    this.leafIndices = new THREE.InstancedBufferAttribute(
      new Float32Array(leafCount),
      1,
    );
    this.leafSpawnTimes = new THREE.InstancedBufferAttribute(
      new Float32Array(leafCount),
      1,
    );
    this.geometry = Bushes.createGeometry(
      this.leafIndices,
      this.leafSpawnTimes,
    );
    this.leafMaterial = new BushLeafMaterial({
      ...textures,
      params: this.params,
      leafTexture: this.leafTexture,
      leavesPerRow: Bushes.LEAVES_PER_ROW,
    });
    this.mesh = this.createMesh();
    this.warm = false;
  }

  public get clusterCount(): number {
    return this.loaded.length;
  }

  public get loadedClusterCount(): number {
    return this.loadedClusters.length;
  }

  public get drawnLeafCount(): number {
    return this.geometry.instanceCount;
  }

  public applyParams(): void {
    this.leafMaterial.applyParams();
    this.lastFocus.set(Infinity, Infinity);
  }

  public resetParams(): void {
    const defaults = Bushes.defaultParams();
    const { colors } = this.params;
    Object.assign(this.params, { ...defaults, colors });
    colors.shadow.copy(defaults.colors.shadow);
    colors.mid.copy(defaults.colors.mid);
    colors.highlight.copy(defaults.colors.highlight);
    this.applyParams();
  }

  public update(focus: THREE.Vector3, delta: number): void {
    this.leafMaterial.update(focus, delta);
    if (
      this.lastFocus.distanceTo({ x: focus.x, y: focus.z }) < BUSHES.minMove
    ) {
      return;
    }

    this.lastFocus.set(focus.x, focus.z);
    const unloaded = this.unloadFar(focus.x, focus.z);
    const loaded = this.loadNear(focus.x, focus.z);
    if (unloaded || loaded) this.fillSlots();
    this.warm = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.leafMaterial.destroy();
    this.leafTexture.dispose();
  }

  private unloadFar(x: number, z: number): boolean {
    const { activeRadius } = this.params;
    const unloadSq = activeRadius ** 2 + BUSHES.unloadMargin ** 2;
    const before = this.loadedClusters.length;
    for (let slot = this.loadedClusters.length - 1; slot >= 0; slot--) {
      const cluster = this.loadedClusters[slot] ?? 0;
      const dx = (this.centers[cluster * 2] ?? 0) - x;
      const dz = (this.centers[cluster * 2 + 1] ?? 0) - z;
      if (dx * dx + dz * dz <= unloadSq) continue;

      this.loaded[cluster] = 0;
      this.loadedClusters[slot] = this.loadedClusters.at(-1) ?? 0;
      this.loadedClusters.pop();
    }
    return this.loadedClusters.length !== before;
  }

  private loadNear(x: number, z: number): boolean {
    const before = this.loadedClusters.length;
    const now = this.warm ? this.leafMaterial.growTime : Bushes.LONG_AGO;
    this.grid.forEachNear(x, z, this.params.activeRadius, (cluster) => {
      if (this.loaded[cluster]) return;
      this.loaded[cluster] = 1;
      this.spawnTimes[cluster] = now;
      this.loadedClusters.push(cluster);
    });
    return this.loadedClusters.length !== before;
  }

  private createMesh(): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry, this.leafMaterial.material);
    mesh.customDepthMaterial = this.leafMaterial.depthMaterial;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }

  private fillSlots(): void {
    const indices = this.leafIndices.array;
    const spawnTimes = this.leafSpawnTimes.array;
    let slot = 0;
    for (const cluster of this.loadedClusters) {
      const spawnTime = this.spawnTimes[cluster] ?? Bushes.LONG_AGO;
      const end = this.leafStart[cluster + 1] ?? 0;
      for (let leaf = this.leafStart[cluster] ?? 0; leaf < end; leaf++) {
        indices[slot] = leaf;
        spawnTimes[slot] = spawnTime;
        slot++;
      }
    }
    this.geometry.instanceCount = slot;
    for (const attribute of [this.leafIndices, this.leafSpawnTimes]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, slot);
      attribute.needsUpdate = true;
    }
  }

  private static findLeafStarts(
    placement: PlacementSet,
    clusterCount: number,
    leafCount: number,
  ): Uint32Array {
    const rows = placement.types[0] ?? new Float32Array();
    const bushCount = rows.length / placement.fieldCount;
    const leavesPerBush = leafCount / bushCount;
    const starts = new Uint32Array(clusterCount + 1);
    for (let bush = 0; bush < bushCount; bush++) {
      const cluster =
        rows[bush * placement.fieldCount + BUSH_FIELD.cluster] ?? 0;
      starts[cluster + 1] = (bush + 1) * leavesPerBush;
    }
    for (let cluster = 1; cluster <= clusterCount; cluster++) {
      starts[cluster] = Math.max(
        starts[cluster] ?? 0,
        starts[cluster - 1] ?? 0,
      );
    }
    return starts;
  }

  private static createLeafTexture(
    rows: Float32Array,
    fieldCount: number,
  ): THREE.DataTexture {
    const { LEAVES_PER_ROW, TEXELS_PER_LEAF, CHANNELS } = Bushes;
    const leafCount = rows.length / fieldCount;
    const width = LEAVES_PER_ROW * TEXELS_PER_LEAF;
    const height = Math.max(1, Math.ceil(leafCount / LEAVES_PER_ROW));
    const data = new Float32Array(width * height * CHANNELS);
    for (let leaf = 0; leaf < leafCount; leaf++) {
      const row = leaf * fieldCount;
      data.set(
        [
          rows[row + LEAF_FIELD.x] ?? 0,
          rows[row + LEAF_FIELD.y] ?? 0,
          rows[row + LEAF_FIELD.z] ?? 0,
          rows[row + LEAF_FIELD.size] ?? 0,
          rows[row + LEAF_FIELD.normalX] ?? 0,
          rows[row + LEAF_FIELD.normalY] ?? 0,
          rows[row + LEAF_FIELD.normalZ] ?? 0,
          0,
        ],
        leaf * TEXELS_PER_LEAF * CHANNELS,
      );
    }
    const texture = new THREE.DataTexture(
      data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    texture.needsUpdate = true;
    return texture;
  }

  private static createGeometry(
    leafIndices: THREE.InstancedBufferAttribute,
    leafSpawnTimes: THREE.InstancedBufferAttribute,
  ): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute('leafIndex', leafIndices);
    geometry.setAttribute('leafSpawnT', leafSpawnTimes);
    plane.dispose();
    geometry.instanceCount = 0;
    return geometry;
  }

  private static defaultParams(): BushesParams {
    const {
      activeRadius,
      colors,
      colorVariation,
      variationTiling,
      wind,
      push,
    } = BUSHES;
    return {
      activeRadius,
      colors: {
        shadow: new THREE.Color(colors.shadow),
        mid: new THREE.Color(colors.mid),
        highlight: new THREE.Color(colors.highlight),
      },
      colorVariation,
      variationTiling,
      breezeScale: wind.breezeScale,
      squallScale: wind.squallScale,
      pushRadius: push.radius,
      pushStrength: push.strength,
      velocitySmoothing: push.velocitySmoothing,
    };
  }
}
