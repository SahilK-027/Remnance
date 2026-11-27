import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ROCKS } from '../../../Config/rocks';
import type { PlacementSet, ScatterType } from '../../../Types/placement';
import type { RocksParams, RocksSetup } from '../../../Types/rocks';
import type Physics from '../../Core/Physics/Physics';
import Scatter from '../Placement/Scatter';
import RockMoss from './RockMoss';

export default class Rocks {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly MATRIX_SIZE = 16;
  private static readonly FRICTION = 1.2;
  private static readonly RESTITUTION = 0.05;
  private static readonly FALLBACK_RADIUS = 0.5; // of scale, when the hull fails
  private static readonly COLLIDER_COLOR = 0x00ff00;
  private static readonly COLLIDER_OPACITY = 0.6;

  private readonly physics: Physics;
  private readonly types: ScatterType[];
  private readonly scatter: Scatter;
  private readonly bodies: RAPIER.RigidBody[];
  private colliderView: THREE.InstancedMesh[];
  private colliderMaterial: THREE.MeshBasicMaterial | null;

  public readonly moss: RockMoss;
  public readonly params: RocksParams;
  public readonly group: THREE.Group;

  public constructor({ models, texture, placement, physics }: RocksSetup) {
    if (placement.types.length !== models.length) {
      throw new Error('Rock placement and models have different type counts');
    }

    this.physics = physics;
    this.moss = new RockMoss();
    this.params = Rocks.defaultParams();
    this.types = models.map((model, i) =>
      Rocks.createType(model, texture, placement, i),
    );
    this.scatter = new Scatter(this.types, ROCKS.scatter);
    this.bodies = [];
    this.colliderView = [];
    this.colliderMaterial = null;
    this.group = new THREE.Group();

    this.setMeshes();
    this.setMoss();
    this.setColliders();
  }

  public get totalCount(): number {
    return this.scatter.totalCount;
  }

  public get activeCount(): number {
    return this.scatter.activeCount;
  }

  public applyParams(): void {
    this.scatter.setActiveRadius(this.params.activeRadius);
    this.moss.setParams(this.params.moss);
  }

  public resetParams(): void {
    const defaults = Rocks.defaultParams();
    this.params.activeRadius = defaults.activeRadius;
    Object.assign(this.params.moss, defaults.moss);
    this.applyParams();
  }

  public showColliders(show: boolean): void {
    if (show) this.createColliderView();
    else this.removeColliderView();
  }

  public update(position: THREE.Vector3): void {
    this.scatter.update(position.x, position.z);
  }

  public destroy(): void {
    for (const body of this.bodies) this.physics.world?.removeRigidBody(body);
    this.removeColliderView();
    this.scatter.destroy();
    for (const type of this.types) {
      type.geometry.dispose();
      type.material.dispose();
    }
    this.group.removeFromParent();
  }

  private setMeshes(): void {
    for (const mesh of this.scatter.meshes) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }
  }

  private setMoss(): void {
    for (const type of this.types) this.moss.apply(type.material);
  }

  private setColliders(): void {
    const world = this.physics.world;
    if (!world) throw new Error('Rocks need a loaded physics world');

    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    for (const type of this.types) {
      const baseVertices = type.geometry.getAttribute('position')
        .array as Float32Array;
      let hullVertices = baseVertices;
      for (let i = 0; i < type.positions.length / 2; i++) {
        matrix.fromArray(type.matrices, i * Rocks.MATRIX_SIZE);
        matrix.decompose(position, rotation, scale);
        const body = world.createRigidBody(
          RAPIER.RigidBodyDesc.fixed()
            .setTranslation(position.x, position.y, position.z)
            .setRotation(rotation),
        );
        const collider = world.createCollider(
          Rocks.createShape(hullVertices, scale.x),
          body,
        );
        if (hullVertices === baseVertices) {
          hullVertices = collider.vertices().map((value) => value / scale.x);
        }
        this.bodies.push(body);
      }
    }
  }

  private createColliderView(): void {
    if (this.colliderMaterial) return;

    this.colliderMaterial = new THREE.MeshBasicMaterial({
      color: Rocks.COLLIDER_COLOR,
      wireframe: true,
      transparent: true,
      opacity: Rocks.COLLIDER_OPACITY,
    });
    for (const type of this.types) {
      const count = type.positions.length / 2;
      const mesh = new THREE.InstancedMesh(
        type.geometry,
        this.colliderMaterial,
        count,
      );
      mesh.instanceMatrix.array.set(type.matrices);
      mesh.frustumCulled = false;
      this.colliderView.push(mesh);
      this.group.add(mesh);
    }
  }

  private removeColliderView(): void {
    for (const mesh of this.colliderView) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    this.colliderView = [];
    this.colliderMaterial?.dispose();
    this.colliderMaterial = null;
  }

  private static defaultParams(): RocksParams {
    const { scatter, moss } = ROCKS;
    return {
      activeRadius: scatter.activeRadius,
      moss: {
        amount: moss.amount,
        sharpness: moss.sharpness,
        noiseScale: moss.noiseScale,
        detailScale: moss.detailScale,
      },
    };
  }

  private static createShape(
    hullVertices: Float32Array,
    size: number,
  ): RAPIER.ColliderDesc {
    const scaled = hullVertices.map((value) => value * size);
    const shape =
      RAPIER.ColliderDesc.convexHull(scaled) ??
      RAPIER.ColliderDesc.ball(size * Rocks.FALLBACK_RADIUS);
    return shape.setFriction(Rocks.FRICTION).setRestitution(Rocks.RESTITUTION);
  }

  private static createType(
    model: GLTF,
    texture: THREE.Texture,
    placement: PlacementSet,
    typeIndex: number,
  ): ScatterType {
    const mesh = Rocks.findMesh(model);
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    geometry.center();
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();

    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    material.side = THREE.FrontSide;
    material.map = texture;

    const size = new THREE.Vector3();
    geometry.boundingBox?.getSize(size);
    const rows = placement.types[typeIndex] ?? new Float32Array();
    const { matrices, positions } = Rocks.placeInstances(
      rows,
      placement.fieldCount,
      size.y / 2,
    );
    return { geometry, material, matrices, positions };
  }

  private static findMesh(model: GLTF): THREE.Mesh {
    const meshes: THREE.Mesh[] = [];
    model.scene.updateWorldMatrix(true, true);
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    const mesh = meshes.at(-1);
    if (!mesh || !(mesh.material instanceof THREE.MeshStandardMaterial)) {
      throw new Error('Rock model has no textured mesh');
    }
    return mesh;
  }

  private static placeInstances(
    rows: Float32Array,
    fieldCount: number,
    halfHeight: number,
  ): { matrices: Float32Array; positions: Float32Array } {
    const count = rows.length / fieldCount;
    const matrices = new Float32Array(count * Rocks.MATRIX_SIZE);
    const positions = new Float32Array(count * 2);
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const rotation = new THREE.Quaternion();
    const scale = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const [x = 0, groundY = 0, z = 0, yaw = 0, size = 1] = rows.subarray(
        i * fieldCount,
        i * fieldCount + fieldCount,
      );
      position.set(x, groundY + halfHeight * size, z);
      rotation.setFromAxisAngle(Rocks.UP, yaw);
      scale.setScalar(size);
      matrix.compose(position, rotation, scale);
      matrix.toArray(matrices, i * Rocks.MATRIX_SIZE);
      positions[i * 2] = x;
      positions[i * 2 + 1] = z;
    }
    return { matrices, positions };
  }
}
