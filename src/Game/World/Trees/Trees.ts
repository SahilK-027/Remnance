import * as THREE from 'three';
import { TREES } from '../../../Config/trees';
import type { PlacementSet } from '../../../Types/placement';
import type { TreesParams, TreesSetup } from '../../../Types/trees';
import InstanceBatch from '../Placement/InstanceBatch';
import PointGrid from '../Placement/PointGrid';
import { placementMatrices } from '../Placement/placementMatrices';
import TreeClusters from './TreeClusters';
import TreeModel from './TreeModel';

export default class Trees {
  private static readonly HIDDEN = -1;

  private readonly models: TreeModel[][]; // per type, per detail level
  private readonly batches: InstanceBatch[][]; // per type, per detail level
  private readonly clusters: TreeClusters;
  private readonly grid: PointGrid;
  private readonly loadedClusters: number[];
  private readonly frustum: THREE.Frustum;
  private readonly viewProjection: THREE.Matrix4;
  private readonly sphere: THREE.Sphere;
  private radius: number; // m, current load radius
  private lastX: number;
  private lastZ: number;
  private hasUpdated: boolean;

  public readonly params: TreesParams;
  public readonly group: THREE.Group;

  public constructor({ types, placement, clusters }: TreesSetup) {
    if (placement.types.length !== types.length) {
      throw new Error('Tree placement and models have different type counts');
    }

    this.models = types.map((type) =>
      type.levels.map((level) => new TreeModel(level)),
    );
    this.batches = Trees.createBatches(this.models, placement);
    this.clusters = new TreeClusters(
      clusters.types[0] ?? new Float32Array(),
      placement,
      this.models.map((levels) => Trees.firstLevel(levels)),
    );
    this.grid = new PointGrid(
      this.clusters.positions,
      TREES.streaming.cellSize,
    );
    this.loadedClusters = [];
    this.frustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.sphere = new THREE.Sphere();
    this.params = Trees.defaultParams();
    this.radius = this.params.radiusGround;
    this.lastX = 0;
    this.lastZ = 0;
    this.hasUpdated = false;
    this.group = new THREE.Group();

    this.setMeshes();
  }

  public get totalCount(): number {
    return this.batches.reduce(
      (sum, levels) => sum + Trees.firstLevel(levels).totalCount,
      0,
    );
  }

  public get drawnCount(): number {
    return this.batches.reduce(
      (sum, levels) =>
        sum +
        levels.reduce((levelSum, batch) => levelSum + batch.activeCount, 0),
      0,
    );
  }

  public get loadedClusterCount(): number {
    return this.loadedClusters.length;
  }

  public get loadRadius(): number {
    return this.radius;
  }

  public applyParams(): void {
    this.radius = this.params.radiusGround;
    this.hasUpdated = false;
  }

  public resetParams(): void {
    Object.assign(this.params, Trees.defaultParams());
    this.applyParams();
  }

  public update(position: THREE.Vector3, camera: THREE.Camera): void {
    this.updateRadius(position.y);
    this.stream(position.x, position.z);
    this.updateTargets(position.x, position.z);
    this.cull(camera);
    for (const levels of this.batches) {
      for (const batch of levels) batch.flush();
    }
  }

  public destroy(): void {
    for (const levels of this.batches) {
      for (const batch of levels) batch.destroy();
    }
    for (const levels of this.models) {
      for (const model of levels) model.destroy();
    }
    this.group.removeFromParent();
  }

  private readonly loadCluster = (cluster: number): void => {
    if (this.clusters.loaded[cluster]) return;

    this.clusters.loaded[cluster] = 1;
    this.loadedClusters.push(cluster);
  };

  private setMeshes(): void {
    for (const levels of this.batches) {
      levels.forEach((batch, level) => {
        batch.mesh.castShadow = level === 0;
        batch.mesh.receiveShadow = false;
        this.group.add(batch.mesh);
      });
    }
  }

  private updateRadius(height: number): void {
    const { radiusGround, radiusPeak } = this.params;
    const { revealHeight, radiusStep } = TREES.streaming;
    const share = THREE.MathUtils.clamp(
      (height - revealHeight[0]) / (revealHeight[1] - revealHeight[0]),
      0,
      1,
    );
    const wanted = THREE.MathUtils.lerp(radiusGround, radiusPeak, share);
    if (Math.abs(wanted - this.radius) < radiusStep) return;

    const snapped = Math.round(wanted / radiusStep) * radiusStep;
    if (snapped === this.radius) return;
    this.radius = snapped;
    this.hasUpdated = false;
  }

  private stream(x: number, z: number): void {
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
    this.grid.forEachNear(x, z, this.radius, this.loadCluster);
  }

  private unloadFar(x: number, z: number): void {
    const { unloadMargin } = TREES.streaming;
    const unloadSq = this.radius * this.radius + unloadMargin * unloadMargin;
    const { positions, loaded } = this.clusters;
    let kept = 0;
    for (const cluster of this.loadedClusters) {
      const dx = (positions[cluster * 2] ?? 0) - x;
      const dz = (positions[cluster * 2 + 1] ?? 0) - z;
      if (dx * dx + dz * dz > unloadSq) {
        loaded[cluster] = 0;
        this.show(cluster, Trees.HIDDEN);
      } else {
        this.loadedClusters[kept++] = cluster;
      }
    }
    this.loadedClusters.length = kept;
  }

  private updateTargets(x: number, z: number): void {
    const { positions, target } = this.clusters;
    for (const cluster of this.loadedClusters) {
      const dx = (positions[cluster * 2] ?? 0) - x;
      const dz = (positions[cluster * 2 + 1] ?? 0) - z;
      target[cluster] = this.levelAt(dx * dx + dz * dz, target[cluster] ?? 0);
    }
  }

  private levelAt(distanceSq: number, current: number): number {
    const { near, far } = this.params;
    const { hysteresis } = TREES.levels;
    const nearEdge = current >= 1 ? near - hysteresis : near + hysteresis;
    const farEdge = current >= 2 ? far - hysteresis : far + hysteresis;
    if (distanceSq >= farEdge * farEdge) return 2;
    if (distanceSq >= nearEdge * nearEdge) return 1;
    return 0;
  }

  private cull(camera: THREE.Camera): void {
    const { positions, sphereY, sphereRadius, target, shown } = this.clusters;
    if (!this.params.cull) {
      for (const cluster of this.loadedClusters) {
        this.show(cluster, target[cluster] ?? 0);
      }
      return;
    }

    this.viewProjection
      .copy(camera.matrixWorld)
      .invert()
      .premultiply(camera.projectionMatrix);
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    for (const cluster of this.loadedClusters) {
      const visible = shown[cluster] !== Trees.HIDDEN;
      this.sphere.center.set(
        positions[cluster * 2] ?? 0,
        sphereY[cluster] ?? 0,
        positions[cluster * 2 + 1] ?? 0,
      );
      this.sphere.radius =
        (sphereRadius[cluster] ?? 0) + (visible ? TREES.levels.cullMargin : 0);
      const inView = this.frustum.intersectsSphere(this.sphere);
      this.show(cluster, inView ? (target[cluster] ?? 0) : Trees.HIDDEN);
    }
  }

  private show(cluster: number, level: number): void {
    const from = this.clusters.shown[cluster] ?? Trees.HIDDEN;
    if (from === level) return;

    this.clusters.shown[cluster] = level;
    this.clusters.forEachMember(cluster, (type, instance) => {
      const levels = this.batches[type];
      levels?.[from]?.unload(instance);
      levels?.[level]?.load(instance);
    });
  }

  private static createBatches(
    models: readonly (readonly TreeModel[])[],
    placement: PlacementSet,
  ): InstanceBatch[][] {
    return models.map((levels, type) => {
      const matrices = placementMatrices(
        placement.types[type] ?? new Float32Array(),
        placement.fieldCount,
        Trees.firstLevel(levels).halfHeight,
      );
      return levels.map(
        (model) => new InstanceBatch(model.geometry, model.materials, matrices),
      );
    });
  }

  private static firstLevel<T>(levels: readonly T[]): T {
    const first = levels[0];
    if (first === undefined) throw new Error('Tree type has no models');
    return first;
  }

  private static defaultParams(): TreesParams {
    const { streaming, levels } = TREES;
    return {
      radiusGround: streaming.radiusGround,
      radiusPeak: streaming.radiusPeak,
      near: levels.near,
      far: levels.far,
      cull: true,
    };
  }
}
