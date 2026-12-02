import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export default class NeckBand {
  private readonly meshes: THREE.SkinnedMesh[];

  public constructor(
    source: THREE.Object3D,
    body: THREE.SkinnedMesh,
    bones: ReadonlyMap<string, THREE.Bone>,
    material: THREE.Material,
  ) {
    this.meshes = [];
    const copy = cloneSkinned(source);
    copy.traverse((child) => {
      if (child instanceof THREE.SkinnedMesh)
        this.meshes.push(child as THREE.SkinnedMesh);
    });
    const parent = body.parent;
    for (const mesh of this.meshes) {
      const skeleton = new THREE.Skeleton(
        mesh.skeleton.bones.map(
          (bone) => bones.get(bone.name) ?? new THREE.Bone(),
        ),
        mesh.skeleton.boneInverses.map((inverse) => inverse.clone()),
      );
      mesh.material = material;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      parent?.add(mesh);
      mesh.position.copy(body.position);
      mesh.quaternion.copy(body.quaternion);
      mesh.scale.copy(body.scale);
      mesh.updateMatrixWorld(true);
      mesh.bind(skeleton, body.bindMatrix.clone());
    }
  }

  public get parts(): readonly THREE.Mesh[] {
    return this.meshes;
  }

  public setShadows(on: boolean): void {
    for (const mesh of this.meshes) mesh.castShadow = on;
  }

  public destroy(): void {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
    }
    this.meshes.length = 0;
  }
}
