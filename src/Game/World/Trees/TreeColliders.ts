import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import { TREES } from '../../../Config/trees';
import type { PlacementSet } from '../../../Types/placement';
import type { TreeCollidersSetup } from '../../../Types/trees';
import { createColliderViewMaterial } from '../../Core/Physics/colliderViewMaterial';
import type Physics from '../../Core/Physics/Physics';
import type TreeBends from './TreeBends';
import type TreeClusters from './TreeClusters';
import type TreeTrunks from './TreeTrunks';

export default class TreeColliders {
  private readonly physics: Physics;
  private readonly placement: PlacementSet;
  private readonly clusters: TreeClusters;
  private readonly trunks: TreeTrunks;
  private readonly bends: readonly (TreeBends | null)[];
  private readonly byCluster: RAPIER.Collider[][]; // empty while a cluster has none
  private readonly matrix: THREE.Matrix4;
  private readonly middle: THREE.Vector3; // of the solid part of a trunk
  private readonly rotation: THREE.Quaternion;
  private readonly axis: THREE.Vector3;
  private readonly size: THREE.Vector3;
  private view: THREE.InstancedMesh<
    THREE.CylinderGeometry,
    THREE.MeshBasicMaterial
  > | null;
  private viewDirty: boolean;

  public readonly group: THREE.Group;

  public constructor({
    physics,
    placement,
    clusters,
    trunks,
    bends,
  }: TreeCollidersSetup) {
    this.physics = physics;
    this.placement = placement;
    this.clusters = clusters;
    this.trunks = trunks;
    this.bends = bends;
    this.byCluster = Array.from(
      { length: clusters.loaded.length },
      (): RAPIER.Collider[] => [],
    );
    this.matrix = new THREE.Matrix4();
    this.middle = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.axis = new THREE.Vector3();
    this.size = new THREE.Vector3();
    this.view = null;
    this.viewDirty = false;
    this.group = new THREE.Group();
  }

  public get count(): number {
    return this.byCluster.reduce((sum, colliders) => sum + colliders.length, 0);
  }

  public showView(show: boolean): void {
    if (show) this.createView();
    else this.removeView();
  }

  public remove(cluster: number): void {
    const colliders = this.byCluster[cluster];
    if (!colliders) return;

    for (const collider of colliders) {
      this.physics.untagCollider('trees', collider.handle);
      this.physics.world?.removeCollider(collider, false);
    }
    colliders.length = 0;
    this.viewDirty = true;
  }

  public update(
    x: number,
    z: number,
    radius: number,
    loadedClusters: readonly number[],
    budget: number,
  ): void {
    const { unloadMargin } = PHYSICS.colliderStreaming;
    const { nearRadius } = TREES.colliders;
    const inSq = radius * radius;
    const outSq = (radius + unloadMargin) ** 2;
    const nearSq = nearRadius * nearRadius;
    const { positions } = this.clusters;
    let left = budget;
    for (const cluster of loadedClusters) {
      const dx = (positions[cluster * 2] ?? 0) - x;
      const dz = (positions[cluster * 2 + 1] ?? 0) - z;
      const distanceSq = dx * dx + dz * dz;
      const built = (this.byCluster[cluster]?.length ?? 0) > 0;
      if (!built && distanceSq < inSq && (left > 0 || distanceSq < nearSq)) {
        this.build(cluster);
        left--;
      } else if (built && distanceSq > outSq) {
        this.remove(cluster);
      }
    }
    if (this.viewDirty) this.syncView();
  }

  public destroy(): void {
    for (let cluster = 0; cluster < this.byCluster.length; cluster++) {
      this.remove(cluster);
    }
    this.removeView();
    this.group.removeFromParent();
  }

  private build(cluster: number): void {
    const world = this.physics.world;
    const colliders = this.byCluster[cluster];
    if (!world || !colliders) return;

    const { fitHeight, halfHeight, friction, restitution } = TREES.colliders;
    const { fieldCount } = this.placement;
    this.clusters.forEachMember(cluster, (type, instance) => {
      const rows = this.placement.types[type];
      if (!rows) return;
      const row = instance * fieldCount;
      const x = rows[row + PLACEMENT_FIELD.x] ?? 0;
      const groundY = rows[row + PLACEMENT_FIELD.groundY] ?? 0;
      const z = rows[row + PLACEMENT_FIELD.z] ?? 0;
      const scale = rows[row + PLACEMENT_FIELD.scale] ?? 1;
      const yaw = rows[row + PLACEMENT_FIELD.yaw] ?? 0;
      const ring = this.trunks.ringAt(type, fitHeight, scale);
      if (!ring) return;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const { middle, rotation } = this;
      middle.set(ring.x, halfHeight, ring.z);
      rotation.identity();
      const bends = this.bends[type];
      if (bends) {
        middle.divideScalar(scale);
        const tilt = bends.tiltAt(instance, middle.y);
        const way = bends.way(instance) + yaw;
        bends.apply(instance, middle).multiplyScalar(scale);
        this.axis.set(Math.cos(way), 0, -Math.sin(way));
        rotation.setFromAxisAngle(this.axis, tilt);
      }
      const description = RAPIER.ColliderDesc.cylinder(halfHeight, ring.radius)
        .setTranslation(
          x + cos * middle.x + sin * middle.z,
          groundY + middle.y,
          z - sin * middle.x + cos * middle.z,
        )
        .setRotation(rotation)
        .setCollisionGroups(PHYSICS.groups.noArrows)
        .setFriction(friction)
        .setRestitution(restitution);
      const collider = world.createCollider(description);
      this.physics.tagCollider('trees', collider.handle);
      colliders.push(collider);
    });
    this.viewDirty = true;
  }

  private createView(): void {
    if (this.view) return;

    const capacity = this.placement.types.reduce(
      (sum, rows) => sum + rows.length / this.placement.fieldCount,
      0,
    );
    this.view = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 16),
      createColliderViewMaterial(),
      capacity,
    );
    this.view.frustumCulled = false;
    this.group.add(this.view);
    this.syncView();
  }

  private syncView(): void {
    this.viewDirty = false;
    const view = this.view;
    if (!view) return;

    let count = 0;
    for (const colliders of this.byCluster) {
      for (const collider of colliders) {
        const radius = collider.radius();
        this.matrix.compose(
          this.middle.copy(collider.translation()),
          this.rotation.copy(collider.rotation()),
          this.size.set(radius, collider.halfHeight() * 2, radius),
        );
        view.setMatrixAt(count++, this.matrix);
      }
    }
    view.count = count;
    view.instanceMatrix.needsUpdate = true;
  }

  private removeView(): void {
    if (!this.view) return;

    this.view.removeFromParent();
    this.view.geometry.dispose();
    this.view.material.dispose();
    this.view.dispose();
    this.view = null;
  }
}
