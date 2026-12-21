import * as THREE from 'three';
import { convert, type LitMaterial } from '../../Utils/shading';

export default class StartGate {
  private readonly gate: THREE.Mesh;
  private readonly banner: THREE.Mesh;
  private readonly materials: readonly LitMaterial[]; // the gate's and the banner's

  public constructor(
    gate: THREE.Mesh,
    banner: THREE.Mesh,
    matrix: THREE.Matrix4,
    parent: THREE.Object3D,
  ) {
    const wood = convert(gate.material as LitMaterial, 'lambert');
    const cloth = convert(banner.material as LitMaterial, 'lambert');
    this.materials = [wood, cloth];
    this.gate = new THREE.Mesh(gate.geometry, wood);
    this.banner = new THREE.Mesh(banner.geometry, cloth);
    this.setMeshes(matrix, parent);
  }

  public destroy(): void {
    for (const material of this.materials) material.dispose();
    this.gate.removeFromParent();
    this.banner.removeFromParent();
  }

  private setMeshes(matrix: THREE.Matrix4, parent: THREE.Object3D): void {
    this.gate.name = 'startGate';
    this.banner.name = 'startBanner';
    for (const mesh of [this.gate, this.banner]) {
      mesh.applyMatrix4(matrix);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
    }
  }
}
