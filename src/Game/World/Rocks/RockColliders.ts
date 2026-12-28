import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';
import { PLAYER } from '../../../Config/player';
import { ROCKS } from '../../../Config/rocks';
import type { ColliderType } from '../../../Types/placement';
import { createColliderViewMaterial } from '../../Core/Physics/colliderViewMaterial';
import type Physics from '../../Core/Physics/Physics';
import { topCorner } from '../../Utils/topCorner';
import PointGrid from '../Placement/PointGrid';
import type HeightField from '../Terrain/HeightField';

export default class RockColliders {
  private static readonly MATRIX_SIZE = 16;

  private readonly physics: Physics;
  private readonly heightField: HeightField;
  private readonly types: readonly ColliderType[];
  private readonly grids: PointGrid[];
  private readonly bodies: (RAPIER.RigidBody | undefined)[][];
  private readonly built: number[][];
  private readonly hulls: (Float32Array | null)[]; // hull corners at scale 1, per type
  private readonly hullGeometries: (THREE.BufferGeometry | null)[];
  private readonly matrix: THREE.Matrix4;
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly scale: THREE.Vector3;
  private readonly lastFocus: THREE.Vector2;
  private primed: boolean; // false until the first pass, which has no budget
  private pending: boolean; // the budget left rocks in range unbuilt
  private view: (THREE.InstancedMesh | undefined)[] | null; // per type, missing until its hull is known
  private viewMaterial: THREE.MeshBasicMaterial | null;
  private viewDirty: boolean;

  public readonly group: THREE.Group;

  public constructor(
    physics: Physics,
    heightField: HeightField,
    types: readonly ColliderType[],
  ) {
    this.physics = physics;
    this.heightField = heightField;
    this.types = types;
    this.grids = types.map(
      (type) => new PointGrid(type.positions, ROCKS.colliders.cellSize),
    );
    this.bodies = types.map(() => []);
    this.built = types.map(() => []);
    this.hulls = types.map(() => null);
    this.hullGeometries = types.map(() => null);
    this.matrix = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.lastFocus = new THREE.Vector2(Infinity, Infinity);
    this.primed = false;
    this.pending = false;
    this.view = null;
    this.viewMaterial = null;
    this.viewDirty = false;
    this.group = new THREE.Group();
  }

  public get count(): number {
    return this.built.reduce((sum, indices) => sum + indices.length, 0);
  }

  public showView(show: boolean): void {
    if (show) {
      this.view ??= [];
      this.syncView();
    } else {
      this.removeView();
    }
  }

  public update(x: number, z: number): void {
    const moved =
      this.lastFocus.distanceTo({ x, y: z }) >= ROCKS.scatter.minMove;
    if (!moved && !this.pending) return;

    this.lastFocus.set(x, z);
    this.removeFar(x, z);
    this.buildNear(x, z);
    this.primed = true;
    if (this.viewDirty) this.syncView();
  }

  public destroy(): void {
    this.built.forEach((indices, type) => {
      for (const index of indices) this.remove(type, index);
      indices.length = 0;
    });
    this.removeView();
    for (const geometry of this.hullGeometries) geometry?.dispose();
    this.group.removeFromParent();
  }

  private removeFar(x: number, z: number): void {
    const { radius, unloadMargin } = PHYSICS.colliderStreaming;
    const outSq = (radius + unloadMargin) ** 2;
    this.types.forEach(({ positions }, type) => {
      const indices = this.built[type] ?? [];
      for (let slot = indices.length - 1; slot >= 0; slot--) {
        const index = indices[slot] ?? 0;
        const dx = (positions[index * 2] ?? 0) - x;
        const dz = (positions[index * 2 + 1] ?? 0) - z;
        if (dx * dx + dz * dz <= outSq) continue;
        this.remove(type, index);
        indices[slot] = indices.at(-1) ?? 0;
        indices.pop();
      }
    });
  }

  private buildNear(x: number, z: number): void {
    const { radius } = PHYSICS.colliderStreaming;
    const { budget, nearRadius } = ROCKS.colliders;
    const nearSq = nearRadius * nearRadius;
    let left = this.primed ? budget : Infinity;
    this.pending = false;
    this.grids.forEach((grid, type) => {
      const { positions } = this.types[type] ?? { positions: [] };
      grid.forEachNear(x, z, radius, (index) => {
        if (this.bodies[type]?.[index]) return;
        const dx = (positions[index * 2] ?? 0) - x;
        const dz = (positions[index * 2 + 1] ?? 0) - z;
        if (left <= 0 && dx * dx + dz * dz >= nearSq) {
          this.pending = true;
          return;
        }
        this.build(type, index);
        left--;
      });
    });
  }

  private build(type: number, index: number): void {
    const world = this.physics.world;
    const scatterType = this.types[type];
    if (!world || !scatterType) return;

    this.matrix.fromArray(
      scatterType.matrices,
      index * RockColliders.MATRIX_SIZE,
    );
    this.matrix.decompose(this.position, this.rotation, this.scale);
    const size = this.scale.x;
    const corners =
      this.hulls[type] ??
      (scatterType.geometry.getAttribute('position').array as Float32Array);
    const axes = [this.scale.x, this.scale.y, this.scale.z];
    const { friction, restitution, fallbackRadius } = ROCKS.colliders;
    const sized = corners.map((value, i) => value * (axes[i % 3] ?? size));
    const shape = (
      RAPIER.ColliderDesc.convexHull(sized) ??
      RAPIER.ColliderDesc.ball(size * fallbackRadius)
    )
      .setFriction(friction)
      .setRestitution(restitution);
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(this.position.x, this.position.y, this.position.z)
        .setRotation(this.rotation),
    );
    const collider = world.createCollider(shape, body);
    if (this.isSmall(sized))
      this.physics.stepUps.set(collider.handle, PLAYER.stairs.height);
    if (
      !this.hulls[type] &&
      collider.shapeType() === RAPIER.ShapeType.ConvexPolyhedron
    ) {
      this.setHull(type, collider, axes);
    }
    (this.bodies[type] ?? [])[index] = body;
    this.built[type]?.push(index);
    this.viewDirty = true;
  }

  private isSmall(corners: ArrayLike<number>): boolean {
    const { x, y, z } = this.position;
    const top = y + topCorner(corners, this.rotation);
    return top - this.heightField.getHeight(x, z) <= PLAYER.stairs.height;
  }

  private setHull(
    type: number,
    collider: RAPIER.Collider,
    axes: readonly number[],
  ): void {
    const corners = collider
      .vertices()
      .map((value, i) => value / (axes[i % 3] ?? 1));
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
    geometry.setIndex(Array.from(collider.indices() ?? []));
    this.hulls[type] = corners;
    this.hullGeometries[type] = geometry;
  }

  private remove(type: number, index: number): void {
    const bodies = this.bodies[type];
    const body = bodies?.[index];
    if (!bodies || !body) return;

    this.physics.stepUps.delete(body.collider(0).handle);
    this.physics.world?.removeRigidBody(body);
    bodies[index] = undefined;
    this.viewDirty = true;
  }

  private syncView(): void {
    this.viewDirty = false;
    const view = this.view;
    if (!view) return;

    this.types.forEach((scatterType, type) => {
      const geometry = this.hullGeometries[type];
      if (!geometry) return;
      const mesh = view[type] ?? this.createViewMesh(type, geometry);
      let count = 0;
      for (const index of this.built[type] ?? []) {
        this.matrix.fromArray(
          scatterType.matrices,
          index * RockColliders.MATRIX_SIZE,
        );
        mesh.setMatrixAt(count++, this.matrix);
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  private createViewMesh(
    type: number,
    geometry: THREE.BufferGeometry,
  ): THREE.InstancedMesh {
    this.viewMaterial ??= createColliderViewMaterial();
    const capacity = (this.types[type]?.positions.length ?? 0) / 2;
    const mesh = new THREE.InstancedMesh(geometry, this.viewMaterial, capacity);
    mesh.frustumCulled = false;
    (this.view ?? [])[type] = mesh;
    this.group.add(mesh);
    return mesh;
  }

  private removeView(): void {
    for (const mesh of this.view ?? []) {
      if (!mesh) continue;
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.view = null;
    this.viewMaterial?.dispose();
    this.viewMaterial = null;
  }
}
