import * as THREE from 'three';
import { TREES } from '../../../Config/trees';
import type { PlacementSet } from '../../../Types/placement';
import type { TreesParams, TreesSetup } from '../../../Types/trees';
import InstanceBatch from '../Placement/InstanceBatch';
import PointGrid from '../Placement/PointGrid';
import { placementMatrices } from '../Placement/placementMatrices';
import TreeModel from './TreeModel';

export default class Trees {
  private static readonly CLUSTER_FIELD = 5;

  private readonly models: TreeModel[];
  private readonly batches: InstanceBatch[];
  private readonly clusterPositions: Float32Array; // centre x, z per cluster
  private readonly memberStart: Uint32Array; // first member of each cluster, plus one end
  private readonly memberType: Uint8Array;
  private readonly memberInstance: Uint32Array;
  private readonly clusterLoaded: Uint8Array;
  private readonly loadedClusters: number[];
  private readonly grid: PointGrid;
  private lastX: number;
  private lastZ: number;
  private hasUpdated: boolean;

  public readonly params: TreesParams;
  public readonly group: THREE.Group;

  public constructor({ types, placement, clusters }: TreesSetup) {
    if (placement.types.length !== types.length) {
      throw new Error('Tree placement and models have different type counts');
    }

    this.models = types.map((type) => new TreeModel(type));
    this.batches = this.models.map(
      (model, i) =>
        new InstanceBatch(
          model.geometry,
          model.materials,
          placementMatrices(
            placement.types[i] ?? new Float32Array(),
            placement.fieldCount,
            model.halfHeight,
          ),
        ),
    );
    this.clusterPositions = clusters.types[0] ?? new Float32Array();
    const clusterCount = this.clusterPositions.length / 2;
    this.memberStart = new Uint32Array(clusterCount + 1);
    this.memberType = new Uint8Array(this.totalCount);
    this.memberInstance = new Uint32Array(this.totalCount);
    this.clusterLoaded = new Uint8Array(clusterCount);
    this.loadedClusters = [];
    this.grid = new PointGrid(this.clusterPositions, TREES.streaming.cellSize);
    this.lastX = 0;
    this.lastZ = 0;
    this.hasUpdated = false;
    this.params = Trees.defaultParams();
    this.group = new THREE.Group();

    this.setMembers(placement);
    this.setMeshes();
  }

  public get totalCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.totalCount, 0);
  }

  public get activeCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.activeCount, 0);
  }

  public applyParams(): void {
    this.hasUpdated = false;
  }

  public resetParams(): void {
    Object.assign(this.params, Trees.defaultParams());
    this.applyParams();
  }

  public update(position: THREE.Vector3): void {
    const { x, z } = position;
    const moveX = x - this.lastX;
    const moveZ = z - this.lastZ;
    const { minMove } = TREES.streaming;
    if (this.hasUpdated && moveX * moveX + moveZ * moveZ < minMove * minMove) {
      return;
    }
    this.hasUpdated = true;
    this.lastX = x;
    this.lastZ = z;

    this.unloadFar(x, z);
    this.grid.forEachNear(x, z, this.params.activeRadius, this.loadCluster);
    for (const batch of this.batches) batch.flush();
  }

  public destroy(): void {
    for (const batch of this.batches) batch.destroy();
    for (const model of this.models) model.destroy();
    this.group.removeFromParent();
  }

  private readonly loadCluster = (cluster: number): void => {
    if (this.clusterLoaded[cluster]) return;

    this.clusterLoaded[cluster] = 1;
    this.loadedClusters.push(cluster);
    this.forEachMember(cluster, (batch, instance) => {
      batch.load(instance);
    });
  };

  private setMembers(placement: PlacementSet): void {
    const { fieldCount } = placement;
    const clusterOf = (type: number, instance: number): number =>
      placement.types[type]?.[instance * fieldCount + Trees.CLUSTER_FIELD] ?? 0;

    this.batches.forEach((batch, type) => {
      for (let instance = 0; instance < batch.totalCount; instance++) {
        const cluster = clusterOf(type, instance);
        this.memberStart[cluster + 1] =
          (this.memberStart[cluster + 1] ?? 0) + 1;
      }
    });
    for (let cluster = 1; cluster < this.memberStart.length; cluster++) {
      this.memberStart[cluster] =
        (this.memberStart[cluster] ?? 0) + (this.memberStart[cluster - 1] ?? 0);
    }
    const fill = this.memberStart.slice(0, -1);
    this.batches.forEach((batch, type) => {
      for (let instance = 0; instance < batch.totalCount; instance++) {
        const cluster = clusterOf(type, instance);
        const member = fill[cluster] ?? 0;
        this.memberType[member] = type;
        this.memberInstance[member] = instance;
        fill[cluster] = member + 1;
      }
    });
  }

  private setMeshes(): void {
    for (const batch of this.batches) {
      batch.mesh.castShadow = true;
      batch.mesh.receiveShadow = false;
      this.group.add(batch.mesh);
    }
  }

  private unloadFar(x: number, z: number): void {
    const { activeRadius } = this.params;
    const { unloadMargin } = TREES.streaming;
    const unloadSq = activeRadius * activeRadius + unloadMargin * unloadMargin;
    let kept = 0;
    for (const cluster of this.loadedClusters) {
      const dx = (this.clusterPositions[cluster * 2] ?? 0) - x;
      const dz = (this.clusterPositions[cluster * 2 + 1] ?? 0) - z;
      if (dx * dx + dz * dz > unloadSq) {
        this.clusterLoaded[cluster] = 0;
        this.forEachMember(cluster, (batch, instance) => {
          batch.unload(instance);
        });
      } else {
        this.loadedClusters[kept++] = cluster;
      }
    }
    this.loadedClusters.length = kept;
  }

  private forEachMember(
    cluster: number,
    visit: (batch: InstanceBatch, instance: number) => void,
  ): void {
    const end = this.memberStart[cluster + 1] ?? 0;
    for (let member = this.memberStart[cluster] ?? 0; member < end; member++) {
      const batch = this.batches[this.memberType[member] ?? 0];
      if (batch) visit(batch, this.memberInstance[member] ?? 0);
    }
  }

  private static defaultParams(): TreesParams {
    return { activeRadius: TREES.streaming.activeRadius };
  }
}
