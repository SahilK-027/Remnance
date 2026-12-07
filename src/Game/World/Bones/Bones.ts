import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BONES } from '../../../Config/bones';
import type {
  BoneColliderShape,
  BonesEvents,
  BonesSetup,
} from '../../../Types/bones';
import type { Season } from '../../../Types/seasons';
import EventEmitter from '../../Core/EventEmitter';
import { placementMatrices } from '../Placement/placementMatrices';
import BoneColliders from './BoneColliders';
import BoneMaterial from './BoneMaterial';

export default class Bones {
  private readonly meshes: THREE.Mesh[];
  private readonly colliders: BoneColliders;

  public readonly look: BoneMaterial;
  public readonly events: EventEmitter<BonesEvents>;
  public readonly visitSpots: THREE.Vector3[]; // one per skeleton
  public readonly group: THREE.Group;

  public constructor({ skeletons, placement, physics }: BonesSetup) {
    if (placement.types.length !== skeletons.length) {
      throw new Error('Bone placement and skeletons have different counts');
    }

    this.look = new BoneMaterial();
    const matrices = placement.types.map((rows) =>
      Bones.firstMatrix(placementMatrices(rows, placement.fieldCount, 0)),
    );
    this.meshes = skeletons.map((skeleton, i) =>
      Bones.createMesh(
        skeleton.model,
        this.look.material,
        matrices[i] ?? new THREE.Matrix4(),
      ),
    );
    this.colliders = new BoneColliders(
      physics,
      skeletons.map((skeleton, i) =>
        Bones.createShape(
          skeleton.collider,
          matrices[i] ?? new THREE.Matrix4(),
        ),
      ),
    );
    this.events = new EventEmitter();
    this.visitSpots = this.meshes.map((mesh) => Bones.visitSpot(mesh));
    this.group = new THREE.Group();

    this.setMeshes();
  }

  public get colliderCount(): number {
    return this.colliders.count;
  }

  public visit(index: number): void {
    const spot = this.visitSpots[index];
    if (spot) this.events.emit('visit', spot);
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    this.look.applySeason(from, to, progress);
  }

  public showColliders(show: boolean): void {
    this.colliders.showView(show);
  }

  public update(position: THREE.Vector3): void {
    this.colliders.update(position.x, position.z);
  }

  public destroy(): void {
    this.colliders.destroy();
    for (const mesh of this.meshes) mesh.geometry.dispose();
    this.look.destroy();
    this.group.removeFromParent();
  }

  private setMeshes(): void {
    for (const mesh of this.meshes) this.group.add(mesh);
    this.group.add(this.colliders.group);
  }

  private static visitSpot(mesh: THREE.Mesh): THREE.Vector3 {
    mesh.geometry.computeBoundingBox();
    const side = (mesh.geometry.boundingBox?.max.z ?? 0) + BONES.visitGap;
    return new THREE.Vector3(0, 0, side).applyMatrix4(mesh.matrix);
  }

  private static firstMatrix(matrices: Float32Array): THREE.Matrix4 {
    return new THREE.Matrix4().fromArray(matrices);
  }

  private static createMesh(
    model: GLTF,
    material: THREE.Material,
    matrix: THREE.Matrix4,
  ): THREE.Mesh {
    const geometry = Bones.bakedGeometry(model);
    if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(matrix);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private static createShape(
    model: GLTF,
    matrix: THREE.Matrix4,
  ): BoneColliderShape {
    const geometry = Bones.bakedGeometry(model);
    const scale = new THREE.Vector3().setFromMatrixScale(matrix);
    geometry.scale(scale.x, scale.y, scale.z);
    const vertices = Float32Array.from(geometry.getAttribute('position').array);
    const indices = Uint32Array.from(geometry.getIndex()?.array ?? []);
    geometry.dispose();
    const unscaled = matrix
      .clone()
      .scale(new THREE.Vector3(1 / scale.x, 1 / scale.y, 1 / scale.z));
    return { vertices, indices, matrix: unscaled };
  }

  private static bakedGeometry(model: GLTF): THREE.BufferGeometry {
    let found: THREE.Mesh | null = null;
    model.scene.updateWorldMatrix(true, true);
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh) found = child;
    });
    const mesh = found as THREE.Mesh | null;
    if (!mesh) throw new Error('Bone model has no mesh');
    const geometry = mesh.geometry.clone();
    geometry.applyMatrix4(mesh.matrixWorld);
    return geometry;
  }
}
