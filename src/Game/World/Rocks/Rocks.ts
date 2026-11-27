import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ROCKS } from '../../../Config/rocks';
import type { PlacementSet, ScatterType } from '../../../Types/placement';
import type Physics from '../../Physics/Physics';
import Scatter from '../Placement/Scatter';

interface RockPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly halfHeight: number; // m at scale 1
}

export default class Rocks {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly FRICTION = 1.2;
  private static readonly RESTITUTION = 0.05;
  private static readonly COLLIDER_COLOR = 0x00ff00;
  private static readonly COLLIDER_OPACITY = 0.6;
  private static readonly FALLBACK_RADIUS = 0.5; // of scale, when the hull fails

  private readonly scatter: Scatter;
  private readonly parts: RockPart[];
  private readonly physics: Physics;
  private readonly bodies: RAPIER.RigidBody[];
  private readonly types: ScatterType[];
  private colliderView: THREE.Group | null;

  public readonly group: THREE.Group;

  public constructor(
    models: readonly GLTF[],
    texture: THREE.Texture,
    placement: PlacementSet,
    physics: Physics,
  ) {
    this.physics = physics;
    this.bodies = [];
    this.parts = models.map((model) => Rocks.createPart(model, texture));
    this.colliderView = null;
    this.types = this.parts.map((part, i) =>
      Rocks.createType(part, placement.types[i], placement.fieldCount),
    );
    this.parts.forEach((part, i) => {
      this.createColliders(part, placement.types[i], placement.fieldCount);
    });
    this.scatter = new Scatter(this.types, ROCKS.scatter);
    this.group = new THREE.Group();
    for (const mesh of this.scatter.meshes) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  public update(position: THREE.Vector3): void {
    this.scatter.update(position.x, position.z);
  }

  public get totalCount(): number {
    return this.scatter.totalCount;
  }

  public get activeCount(): number {
    return this.scatter.activeCount;
  }

  public setActiveRadius(radius: number): void {
    this.scatter.setActiveRadius(radius);
  }

  public showColliders(show: boolean): void {
    if (show === (this.colliderView !== null)) return;
    if (this.colliderView) {
      this.disposeColliderView(this.colliderView);
      this.colliderView = null;
      return;
    }

    const material = new THREE.MeshBasicMaterial({
      color: Rocks.COLLIDER_COLOR,
      wireframe: true,
      transparent: true,
      opacity: Rocks.COLLIDER_OPACITY,
    });
    this.colliderView = new THREE.Group();
    for (const type of this.types) {
      const count = type.positions.length / 2;
      const mesh = new THREE.InstancedMesh(type.geometry, material, count);
      mesh.instanceMatrix.array.set(type.matrices);
      mesh.frustumCulled = false;
      this.colliderView.add(mesh);
    }
    this.group.add(this.colliderView);
  }

  public destroy(): void {
    if (this.colliderView) this.disposeColliderView(this.colliderView);
    for (const body of this.bodies) this.physics.world?.removeRigidBody(body);
    this.scatter.destroy();
    for (const part of this.parts) {
      part.geometry.dispose();
      part.material.dispose();
    }
    this.group.removeFromParent();
  }

  private static createPart(model: GLTF, texture: THREE.Texture): RockPart {
    const meshes: THREE.Mesh[] = [];
    model.scene.updateWorldMatrix(true, true);
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const mesh = meshes.at(-1);
    if (!mesh || !(mesh.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Rock model has no mesh');
    }

    const rockGeometry = mesh.geometry.clone();
    rockGeometry.applyMatrix4(mesh.matrixWorld);
    const material = mesh.material.clone();
    material.side = THREE.FrontSide;
    material.map = texture;
    rockGeometry.center();
    if (!rockGeometry.hasAttribute('normal'))
      rockGeometry.computeVertexNormals();
    const size = new THREE.Vector3();
    rockGeometry.boundingBox?.getSize(size);
    return { geometry: rockGeometry, material, halfHeight: size.y / 2 };
  }

  private disposeColliderView(view: THREE.Group): void {
    const first = view.children[0];
    if (first instanceof THREE.InstancedMesh) {
      (first.material as THREE.Material).dispose();
    }
    for (const child of view.children) {
      if (child instanceof THREE.InstancedMesh) child.dispose();
    }
    view.removeFromParent();
  }

  private static placeInstance(
    part: RockPart,
    rows: Float32Array | undefined,
    row: number,
    position: THREE.Vector3,
    rotation: THREE.Quaternion,
  ): number {
    const size = rows?.[row + 4] ?? 1;
    position.set(
      rows?.[row] ?? 0,
      (rows?.[row + 1] ?? 0) + part.halfHeight * size,
      rows?.[row + 2] ?? 0,
    );
    rotation.setFromAxisAngle(Rocks.UP, rows?.[row + 3] ?? 0);
    return size;
  }

  private createColliders(
    part: RockPart,
    rows: Float32Array | undefined,
    fieldCount: number,
  ): void {
    const world = this.physics.world;
    if (!world || !rows) return;

    const baseVertices = part.geometry.getAttribute('position')
      .array as Float32Array;
    let hullVertices: Float32Array = baseVertices;
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    for (let row = 0; row < rows.length; row += fieldCount) {
      const size = Rocks.placeInstance(part, rows, row, position, rotation);
      const scaled = new Float32Array(hullVertices.length);
      for (let i = 0; i < hullVertices.length; i++) {
        scaled[i] = (hullVertices[i] ?? 0) * size;
      }
      const shape =
        RAPIER.ColliderDesc.convexHull(scaled) ??
        RAPIER.ColliderDesc.ball(size * Rocks.FALLBACK_RADIUS);
      shape.setFriction(Rocks.FRICTION).setRestitution(Rocks.RESTITUTION);

      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
          .setTranslation(position.x, position.y, position.z)
          .setRotation(rotation),
      );
      const collider = world.createCollider(shape, body);
      if (hullVertices === baseVertices) {
        hullVertices = collider.vertices().map((value) => value / size);
      }
      this.bodies.push(body);
    }
  }

  private static createType(
    part: RockPart,
    rows: Float32Array | undefined,
    fieldCount: number,
  ): ScatterType {
    const count = rows ? rows.length / fieldCount : 0;
    const matrices = new Float32Array(count * 16);
    const positions = new Float32Array(count * 2);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const x = rows?.[i * fieldCount] ?? 0;
      const z = rows?.[i * fieldCount + 2] ?? 0;
      scale.setScalar(
        Rocks.placeInstance(part, rows, i * fieldCount, position, rotation),
      );
      matrix.compose(position, rotation, scale);
      matrix.toArray(matrices, i * 16);
      positions[i * 2] = x;
      positions[i * 2 + 1] = z;
    }
    return {
      geometry: part.geometry,
      material: part.material,
      matrices,
      positions,
    };
  }
}
