import * as THREE from 'three';
import { BUSHES } from '../../../Config/bushes';
import { BUSH_FIELD, LEAF_FIELD } from '../../../Config/placement';
import { TERRAIN } from '../../../Config/terrain';
import leafFragment from '../../../Shaders/Bushes/leaf.frag';
import leafVertex from '../../../Shaders/Bushes/leaf.vert';
import type { BushesSetup } from '../../../Types/bushes';
import type { PlacementSet } from '../../../Types/placement';
import PointGrid from '../Placement/PointGrid';

export default class Bushes {
  private static readonly LEAVES_PER_ROW = 512; // leaf texture is 1024 texels wide, two per leaf
  private static readonly TEXELS_PER_LEAF = 2;
  private static readonly CHANNELS = 4;

  private readonly centers: Float32Array; // x, z per cluster
  private readonly leafStart: Uint32Array; // first leaf of each cluster, plus one end
  private readonly grid: PointGrid;
  private readonly loaded: Uint8Array;
  private readonly loadedClusters: number[];
  private readonly lastFocus: THREE.Vector2;
  private readonly leafTexture: THREE.DataTexture;
  private readonly leafIndices: THREE.InstancedBufferAttribute; // leaf drawn by each slot
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  public readonly mesh: THREE.Mesh;

  public constructor(setup: BushesSetup) {
    const { placement, clusters, leaves } = setup;
    const leafRows = leaves.types[0] ?? new Float32Array();
    const leafCount = leafRows.length / leaves.fieldCount;

    this.centers = clusters.types[0] ?? new Float32Array();
    this.leafStart = Bushes.findLeafStarts(
      placement,
      this.centers.length / 2,
      leafCount,
    );
    this.grid = new PointGrid(this.centers, BUSHES.gridCellSize);
    this.loaded = new Uint8Array(this.centers.length / 2);
    this.loadedClusters = [];
    this.lastFocus = new THREE.Vector2(Infinity, Infinity);
    this.leafTexture = Bushes.createLeafTexture(leafRows, leaves.fieldCount);
    this.leafIndices = new THREE.InstancedBufferAttribute(
      new Float32Array(leafCount),
      1,
    );
    this.geometry = Bushes.createGeometry(this.leafIndices);
    this.material = Bushes.createMaterial(setup, this.leafTexture);
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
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

  public update(focus: THREE.Vector3): void {
    if (
      this.lastFocus.distanceTo({ x: focus.x, y: focus.z }) < BUSHES.minMove
    ) {
      return;
    }

    this.lastFocus.set(focus.x, focus.z);
    const unloaded = this.unloadFar(focus.x, focus.z);
    const loaded = this.loadNear(focus.x, focus.z);
    if (unloaded || loaded) this.fillLeafIndices();
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
    this.leafTexture.dispose();
  }

  private unloadFar(x: number, z: number): boolean {
    const { activeRadius, unloadMargin } = BUSHES;
    const unloadSq = activeRadius ** 2 + unloadMargin ** 2;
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
    this.grid.forEachNear(x, z, BUSHES.activeRadius, (cluster) => {
      if (this.loaded[cluster]) return;
      this.loaded[cluster] = 1;
      this.loadedClusters.push(cluster);
    });
    return this.loadedClusters.length !== before;
  }

  private fillLeafIndices(): void {
    const indices = this.leafIndices.array;
    let slot = 0;
    for (const cluster of this.loadedClusters) {
      const end = this.leafStart[cluster + 1] ?? 0;
      for (let leaf = this.leafStart[cluster] ?? 0; leaf < end; leaf++) {
        indices[slot++] = leaf;
      }
    }
    this.geometry.instanceCount = slot;
    this.leafIndices.clearUpdateRanges();
    this.leafIndices.addUpdateRange(0, slot);
    this.leafIndices.needsUpdate = true;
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
  ): THREE.InstancedBufferGeometry {
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute('leafIndex', leafIndices);
    plane.dispose();
    geometry.instanceCount = 0;
    return geometry;
  }

  private static createMaterial(
    { leafMask, variationMask, lightDirection }: BushesSetup,
    leafTexture: THREE.DataTexture,
  ): THREE.ShaderMaterial {
    const { colors, colorVariation, variationTiling } = BUSHES;
    return new THREE.ShaderMaterial({
      vertexShader: leafVertex,
      fragmentShader: leafFragment,
      defines: { LEAVES_PER_ROW: Bushes.LEAVES_PER_ROW },
      uniforms: {
        ...THREE.UniformsUtils.merge([
          THREE.UniformsLib.lights,
          THREE.UniformsLib.fog,
        ]),
        uLeaves: { value: leafTexture },
        uLeafMask: { value: leafMask },
        uVariationMask: { value: variationMask },
        uTerrainSize: { value: TERRAIN.width },
        uVariationTiling: { value: variationTiling },
        uColorVariation: { value: colorVariation },
        uLightDirection: { value: lightDirection },
        uShadowColor: { value: new THREE.Color(colors.shadow) },
        uMidColor: { value: new THREE.Color(colors.mid) },
        uHighlightColor: { value: new THREE.Color(colors.highlight) },
      },
      side: THREE.DoubleSide,
      lights: true,
      fog: true,
    });
  }
}
