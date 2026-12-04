import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { REGIONS } from '../../../Config/regions';
import type Physics from '../../Core/Physics/Physics';
import type Regions from '../../Sim/Regions/Regions';

export default class BorderColliders {
  private readonly physics: Physics;
  private readonly body: RAPIER.RigidBody | null;
  private readonly byPair: Map<number, number[]>; // segment pair index to collider handles
  private readonly handles: Set<number>;

  public constructor(
    physics: Physics,
    regions: Regions,
    openPairs: ReadonlySet<string>,
  ) {
    this.physics = physics;
    this.byPair = new Map();
    this.handles = new Set();
    this.body =
      physics.world?.createRigidBody(RAPIER.RigidBodyDesc.fixed()) ?? null;

    const open = new Set(
      regions.pairs.flatMap((pair, index) =>
        openPairs.has(pair.key) ? [index] : [],
      ),
    );
    this.build(regions, open);
  }

  public get count(): number {
    return this.handles.size;
  }

  public owns(handle: number): boolean {
    return this.handles.has(handle);
  }

  public removePair(pairIndex: number): void {
    const world = this.physics.world;
    const handles = this.byPair.get(pairIndex);
    if (!world || !handles) return;
    for (const handle of handles) {
      const collider = world.getCollider(handle);
      world.removeCollider(collider, true);
      this.physics.deflectingColliders.delete(handle);
      this.handles.delete(handle);
    }
    this.byPair.delete(pairIndex);
  }

  public destroy(): void {
    for (const handle of this.handles) {
      this.physics.deflectingColliders.delete(handle);
    }
    this.handles.clear();
    this.byPair.clear();
    if (this.body) this.physics.world?.removeRigidBody(this.body);
  }

  private build(regions: Regions, open: ReadonlySet<number>): void {
    const world = this.physics.world;
    if (!world || !this.body) return;
    const {
      top,
      bottom,
      colliderHalfThickness,
      colliderOverlap,
      minColliderLength,
    } = REGIONS.wall;
    const middleY = (top + bottom) / 2;
    const halfHeight = (top - bottom) / 2;
    const rotation = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const { ends, pairs, count } = regions.segments;
    for (let i = 0; i < count; i++) {
      const pair = pairs[i] ?? REGIONS.mixedPair;
      if (open.has(pair)) continue;
      const x1 = ends[i * 4] ?? 0;
      const z1 = ends[i * 4 + 1] ?? 0;
      const x2 = ends[i * 4 + 2] ?? 0;
      const z2 = ends[i * 4 + 3] ?? 0;
      const dx = x2 - x1;
      const dz = z2 - z1;
      const length = Math.hypot(dx, dz);
      if (length < minColliderLength) continue;
      rotation.setFromAxisAngle(up, Math.atan2(-dz, dx));
      const description = RAPIER.ColliderDesc.cuboid(
        length / 2 + colliderOverlap,
        halfHeight,
        colliderHalfThickness,
      )
        .setTranslation((x1 + x2) / 2, middleY, (z1 + z2) / 2)
        .setRotation(rotation)
        .setFriction(0)
        .setRestitution(0);
      const handle = world.createCollider(description, this.body).handle;
      this.physics.deflectingColliders.add(handle);
      this.handles.add(handle);
      const list = this.byPair.get(pair) ?? [];
      list.push(handle);
      this.byPair.set(pair, list);
    }
  }
}
