import * as THREE from 'three';
import { BUSHES } from '../../../Config/bushes';
import { BUSH_FIELD } from '../../../Config/placement';
import type {
  BushesParams,
  BushesSetup,
  LeafParents,
} from '../../../Types/bushes';
import type { PlantSpot } from '../../../Types/fire';
import type { PlacementSet } from '../../../Types/placement';
import type { SeasonBushConfig } from '../../../Types/seasons';
import type { WindState } from '../../../Types/wind';
import { castShadowFromFront } from '../../Utils/shadowFront';
import ClusterStreaming from '../Placement/ClusterStreaming';
import BushLeafMaterial from './BushLeafMaterial';
import { createLeafTexture, LEAVES_PER_ROW } from './leafTexture';
import { LEAF_ROW_FIELDS, unpackLeaves } from './packedLeaves';

export default class Bushes {
  private static readonly LONG_AGO = -1000; // spawn stamp for clusters that never grow in

  private readonly centers: Float32Array; // x, z per cluster
  private readonly leafStart: Uint32Array; // first leaf of each cluster, plus one end
  private readonly bushPositions: Float32Array; // x, z per bush
  private readonly placement: PlacementSet;
  private readonly leavesPerBush: number;
  private readonly shadowFocus: THREE.Vector2;
  private shadowSlots: number; // leading slots that cast shadows
  private readonly streaming: ClusterStreaming;
  private readonly spawnTimes: Float32Array;
  private readonly leafTexture: THREE.DataTexture;
  private readonly leafIndices: THREE.InstancedBufferAttribute;
  private readonly leafSpawnTimes: THREE.InstancedBufferAttribute;
  private readonly geometry: THREE.InstancedBufferGeometry;
  private readonly material: BushLeafMaterial;
  private isShowingFar: boolean; // in the boat opening
  private warm: boolean; // false until the first streaming pass, which skips the grow-in

  public readonly params: BushesParams;
  public readonly mesh: THREE.Mesh;

  public constructor(setup: BushesSetup) {
    const { placement, clusters, leaves, ...textures } = setup;
    const leafCount = leaves.count;

    this.params = Bushes.defaultParams();
    this.centers = clusters.types[0] ?? new Float32Array();
    this.leafStart = Bushes.findLeafStarts(
      placement,
      this.centers.length / 2,
      leafCount,
    );
    this.placement = placement;
    this.bushPositions = Bushes.positions(placement);
    this.leavesPerBush = leafCount / (this.bushPositions.length / 2);
    this.shadowFocus = new THREE.Vector2(Infinity, Infinity);
    this.shadowSlots = 0;
    this.streaming = new ClusterStreaming({
      centers: this.centers,
      cellSize: BUSHES.gridCellSize,
      unloadMargin: BUSHES.unloadMargin,
      minMove: BUSHES.minMove,
      onLoad: this.stampCluster,
    });
    this.spawnTimes = new Float32Array(this.centers.length / 2);
    this.leafTexture = createLeafTexture(
      unpackLeaves(leaves, Bushes.parents(placement, leafCount)),
      LEAF_ROW_FIELDS,
      null,
    );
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
    this.material = new BushLeafMaterial({
      ...textures,
      params: this.params,
      leafTexture: this.leafTexture,
      leavesPerRow: LEAVES_PER_ROW,
    });
    this.mesh = this.createMesh();
    this.isShowingFar = false;
    this.warm = false;
  }

  public get clusterCount(): number {
    return this.streaming.count;
  }

  public get loadedClusterCount(): number {
    return this.streaming.loadedClusters.length;
  }

  public get leafMaterial(): BushLeafMaterial {
    return this.material;
  }

  public get drawnLeafCount(): number {
    return this.geometry.instanceCount;
  }

  public forEachBush(
    x: number,
    z: number,
    reach: number,
    visit: (bush: PlantSpot) => void,
  ): void {
    const { fieldCount, types } = this.placement;
    const rows = types[0] ?? new Float32Array();
    for (const cluster of this.streaming.loadedClusters) {
      const first = (this.leafStart[cluster] ?? 0) / this.leavesPerBush;
      const end = (this.leafStart[cluster + 1] ?? 0) / this.leavesPerBush;
      for (let bush = first; bush < end; bush++) {
        const bushX = this.bushPositions[bush * 2] ?? 0;
        const bushZ = this.bushPositions[bush * 2 + 1] ?? 0;
        if (Math.abs(bushX - x) > reach || Math.abs(bushZ - z) > reach)
          continue;
        const row = bush * fieldCount;
        const scaleX = rows[row + BUSH_FIELD.scaleX] ?? 0;
        const scaleY = rows[row + BUSH_FIELD.scaleY] ?? 0;
        const scaleZ = rows[row + BUSH_FIELD.scaleZ] ?? 0;
        const leaf = Math.min(scaleX, scaleY, scaleZ) * 0.5;
        visit({
          crown: 'bush',
          x: bushX,
          z: bushZ,
          leanX: 0,
          leanZ: 0,
          ground: rows[row + BUSH_FIELD.groundY] ?? 0,
          height: BUSHES.lift + scaleY + leaf,
          radius: Math.max(scaleX, scaleZ) + leaf,
          carry: null,
        });
      }
    }
  }

  public showFar(isShowingFar: boolean): void {
    this.isShowingFar = isShowingFar;
    this.warm = false;
    this.streaming.refresh();
  }

  public applyParams(): void {
    this.material.applyParams();
    this.streaming.refresh();
  }

  public applySeason(bush: SeasonBushConfig): void {
    const { colors } = this.params;
    colors.shadow.setHex(bush.shadowColor);
    colors.mid.setHex(bush.midColor);
    colors.highlight.setHex(bush.highlightColor);
    this.material.applyParams();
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

  public update(focus: THREE.Vector3, delta: number, wind: WindState): void {
    this.material.update(focus, delta, wind);
    const reach = this.isShowingFar
      ? BUSHES.farRadius
      : this.params.activeRadius;
    const streamed = this.streaming.update(focus.x, focus.z, reach);
    const movedX = focus.x - this.shadowFocus.x;
    const movedZ = focus.z - this.shadowFocus.y;
    const movedFar =
      movedX * movedX + movedZ * movedZ >= BUSHES.shadowStep ** 2;
    if (streamed || movedFar) {
      this.shadowFocus.set(focus.x, focus.z);
      this.fillSlots();
    }
    this.warm = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.destroy();
    this.leafTexture.dispose();
  }

  private readonly stampCluster = (cluster: number): void => {
    this.spawnTimes[cluster] = this.warm
      ? this.material.growTime
      : Bushes.LONG_AGO;
  };

  private createMesh(): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry, this.material.material);
    mesh.customDepthMaterial = this.material.depthMaterial;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    castShadowFromFront(mesh, this.geometry, () => this.shadowSlots);
    return mesh;
  }

  private fillSlots(): void {
    const nearSlots = this.writeBushes(0, true);
    this.shadowSlots = nearSlots;
    const slot = this.writeBushes(nearSlots, false);
    this.geometry.instanceCount = slot;
    for (const attribute of [this.leafIndices, this.leafSpawnTimes]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, slot);
      attribute.needsUpdate = true;
    }
  }

  private writeBushes(firstSlot: number, near: boolean): number {
    const indices = this.leafIndices.array;
    const spawnTimes = this.leafSpawnTimes.array;
    const radiusSquared = BUSHES.shadowRadius * BUSHES.shadowRadius;
    const perBush = this.leavesPerBush;
    let slot = firstSlot;
    for (const cluster of this.streaming.loadedClusters) {
      const spawnTime = this.spawnTimes[cluster] ?? Bushes.LONG_AGO;
      const firstBush = (this.leafStart[cluster] ?? 0) / perBush;
      const endBush = (this.leafStart[cluster + 1] ?? 0) / perBush;
      for (let bush = firstBush; bush < endBush; bush++) {
        const dx = (this.bushPositions[bush * 2] ?? 0) - this.shadowFocus.x;
        const dz = (this.bushPositions[bush * 2 + 1] ?? 0) - this.shadowFocus.y;
        const isNear = dx * dx + dz * dz < radiusSquared;
        if (isNear !== near) continue;
        for (let leaf = bush * perBush; leaf < (bush + 1) * perBush; leaf++) {
          indices[slot] = leaf;
          spawnTimes[slot] = spawnTime;
          slot++;
        }
      }
    }
    return slot;
  }

  private static positions(placement: PlacementSet): Float32Array {
    const rows = placement.types[0] ?? new Float32Array();
    const { fieldCount } = placement;
    const bushCount = rows.length / fieldCount;
    const positions = new Float32Array(bushCount * 2);
    for (let bush = 0; bush < bushCount; bush++) {
      positions[bush * 2] = rows[bush * fieldCount + BUSH_FIELD.x] ?? 0;
      positions[bush * 2 + 1] = rows[bush * fieldCount + BUSH_FIELD.z] ?? 0;
    }
    return positions;
  }

  private static parents(
    placement: PlacementSet,
    leafCount: number,
  ): LeafParents {
    const rows = placement.types[0] ?? new Float32Array();
    const { fieldCount } = placement;
    const bushCount = rows.length / fieldCount;
    const centers = new Float32Array(bushCount * 3);
    const scales = new Float32Array(bushCount * 3);
    for (let bush = 0; bush < bushCount; bush++) {
      const row = bush * fieldCount;
      centers[bush * 3] = rows[row + BUSH_FIELD.x] ?? 0;
      centers[bush * 3 + 1] =
        (rows[row + BUSH_FIELD.groundY] ?? 0) + BUSHES.lift;
      centers[bush * 3 + 2] = rows[row + BUSH_FIELD.z] ?? 0;
      scales[bush * 3] = rows[row + BUSH_FIELD.scaleX] ?? 0;
      scales[bush * 3 + 1] = rows[row + BUSH_FIELD.scaleY] ?? 0;
      scales[bush * 3 + 2] = rows[row + BUSH_FIELD.scaleZ] ?? 0;
    }
    return { centers, scales, leavesPerParent: leafCount / bushCount };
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
