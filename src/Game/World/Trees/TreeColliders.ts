import RAPIER from '@dimforge/rapier3d-compat';
import { PLACEMENT_FIELD } from '../../../Config/placement';
import { TREES } from '../../../Config/trees';
import type { PlacementSet } from '../../../Types/placement';
import type { TreeCollidersSetup } from '../../../Types/trees';
import type Physics from '../../Core/Physics/Physics';
import type TreeClusters from './TreeClusters';

export default class TreeColliders {
  private readonly physics: Physics;
  private readonly placement: PlacementSet;
  private readonly clusters: TreeClusters;
  private readonly widths: readonly number[];
  private readonly byCluster: RAPIER.Collider[][]; // empty while a cluster has none

  public constructor({
    physics,
    placement,
    clusters,
    widths,
  }: TreeCollidersSetup) {
    this.physics = physics;
    this.placement = placement;
    this.clusters = clusters;
    this.widths = widths;
    this.byCluster = Array.from(
      { length: clusters.loaded.length },
      (): RAPIER.Collider[] => [],
    );
  }

  public get count(): number {
    return this.byCluster.reduce((sum, colliders) => sum + colliders.length, 0);
  }

  public remove(cluster: number): void {
    const colliders = this.byCluster[cluster];
    if (!colliders) return;

    for (const collider of colliders) {
      this.physics.world?.removeCollider(collider, false);
    }
    colliders.length = 0;
  }

  public update(
    x: number,
    z: number,
    radius: number,
    loadedClusters: readonly number[],
    budget: number,
  ): void {
    const { unloadMargin, nearRadius } = TREES.colliders;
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
  }

  public destroy(): void {
    for (let cluster = 0; cluster < this.byCluster.length; cluster++) {
      this.remove(cluster);
    }
  }

  private build(cluster: number): void {
    const world = this.physics.world;
    const colliders = this.byCluster[cluster];
    if (!world || !colliders) return;

    const { halfHeight, friction, restitution } = TREES.colliders;
    const { fieldCount } = this.placement;
    this.clusters.forEachMember(cluster, (type, instance) => {
      const rows = this.placement.types[type];
      if (!rows) return;
      const row = instance * fieldCount;
      const x = rows[row + PLACEMENT_FIELD.x] ?? 0;
      const groundY = rows[row + PLACEMENT_FIELD.groundY] ?? 0;
      const z = rows[row + PLACEMENT_FIELD.z] ?? 0;
      const scale = rows[row + PLACEMENT_FIELD.scale] ?? 1;
      const halfWidth = (this.widths[type] ?? 0) * scale;
      const description = RAPIER.ColliderDesc.cuboid(
        halfWidth,
        halfHeight,
        halfWidth,
      )
        .setTranslation(x, groundY + halfHeight, z)
        .setFriction(friction)
        .setRestitution(restitution);
      colliders.push(world.createCollider(description));
    });
  }
}
