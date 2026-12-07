import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { BONES } from '../../../Config/bones';
import { PHYSICS } from '../../../Config/physics';
import type { BoneColliderShape } from '../../../Types/bones';
import { createColliderViewMaterial } from '../../Core/Physics/colliderViewMaterial';
import type Physics from '../../Core/Physics/Physics';

export default class BoneColliders {
  private readonly physics: Physics;
  private readonly shapes: readonly BoneColliderShape[];
  private readonly bodies: (RAPIER.RigidBody | null)[];
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly scale: THREE.Vector3;
  private readonly lastFocus: THREE.Vector2;
  private views: THREE.Mesh[];
  private viewMaterial: THREE.MeshBasicMaterial | null;

  public readonly group: THREE.Group;

  public constructor(physics: Physics, shapes: readonly BoneColliderShape[]) {
    this.physics = physics;
    this.shapes = shapes;
    this.bodies = shapes.map(() => null);
    this.position = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.lastFocus = new THREE.Vector2(Infinity, Infinity);
    this.views = [];
    this.viewMaterial = null;
    this.group = new THREE.Group();
  }

  public get count(): number {
    return this.bodies.filter((body) => body !== null).length;
  }

  public showView(show: boolean): void {
    this.removeView();
    if (!show) return;

    this.viewMaterial = createColliderViewMaterial();
    for (const shape of this.shapes) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(shape.vertices, 3),
      );
      geometry.setIndex(new THREE.BufferAttribute(shape.indices, 1));
      const mesh = new THREE.Mesh(geometry, this.viewMaterial);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(shape.matrix);
      this.views.push(mesh);
      this.group.add(mesh);
    }
  }

  public update(x: number, z: number): void {
    if (this.lastFocus.distanceTo({ x, y: z }) < BONES.colliders.minMove) {
      return;
    }
    this.lastFocus.set(x, z);

    const { radius, unloadMargin } = PHYSICS.colliderStreaming;
    const outDistance = radius + unloadMargin;
    this.shapes.forEach((shape, index) => {
      this.position.setFromMatrixPosition(shape.matrix);
      const distance = Math.hypot(this.position.x - x, this.position.z - z);
      const body = this.bodies[index];
      if (!body && distance < radius) this.build(index);
      if (body && distance > outDistance) this.remove(index);
    });
  }

  public destroy(): void {
    for (const index of this.bodies.keys()) this.remove(index);
    this.removeView();
    this.group.removeFromParent();
  }

  private build(index: number): void {
    const world = this.physics.world;
    const shape = this.shapes[index];
    if (!world || !shape) return;

    shape.matrix.decompose(this.position, this.rotation, this.scale);
    const { friction, restitution } = BONES.colliders;
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(this.position.x, this.position.y, this.position.z)
        .setRotation(this.rotation),
    );
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(shape.vertices, shape.indices)
        .setFriction(friction)
        .setRestitution(restitution),
      body,
    );
    this.bodies[index] = body;
  }

  private remove(index: number): void {
    const body = this.bodies[index];
    if (!body) return;

    this.physics.world?.removeRigidBody(body);
    this.bodies[index] = null;
  }

  private removeView(): void {
    for (const mesh of this.views) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.views = [];
    this.viewMaterial?.dispose();
    this.viewMaterial = null;
  }
}
