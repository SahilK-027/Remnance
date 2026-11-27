import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ROCKS } from '../../../Config/rocks';
import type { PlacementSet, ScatterType } from '../../../Types/placement';
import Scatter from '../Placement/Scatter';

interface RockPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly halfHeight: number; // m at scale 1
}

export default class Rocks {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly scatter: Scatter;
  private readonly parts: RockPart[];

  public readonly group: THREE.Group;

  public constructor(
    models: readonly GLTF[],
    texture: THREE.Texture,
    placement: PlacementSet,
  ) {
    this.parts = models.map((model) => Rocks.createPart(model, texture));
    const types = this.parts.map((part, i) =>
      Rocks.createType(part, placement.types[i], placement.fieldCount),
    );
    this.scatter = new Scatter(types, ROCKS.scatter);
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

  public destroy(): void {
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
      const row = i * fieldCount;
      const x = rows?.[row] ?? 0;
      const groundY = rows?.[row + 1] ?? 0;
      const z = rows?.[row + 2] ?? 0;
      const yaw = rows?.[row + 3] ?? 0;
      const size = rows?.[row + 4] ?? 1;
      position.set(x, groundY + part.halfHeight * size, z);
      rotation.setFromAxisAngle(Rocks.UP, yaw);
      scale.setScalar(size);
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
