import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ARCHERY } from '../../../../Config/archery';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import { meshesOf } from '../../../Utils/gltf';

export default class RackArrows {
  private readonly mesh: THREE.InstancedMesh;

  public constructor(parent: THREE.Object3D, model: GLTF) {
    const source = meshesOf(model)[0];
    if (!source) throw new Error('The arrow model holds no mesh');
    const { x, y, z, spacing, perRack } = WIND_TRIAL.rack;
    this.mesh = new THREE.InstancedMesh(
      source.geometry,
      source.material,
      x.length * perRack,
    );
    this.mesh.name = 'rackArrows';
    const pointDown = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(1, 0, 0),
      Math.PI / 2,
    );
    const scale = new THREE.Vector3().setScalar(ARCHERY.arrowScale);
    const position = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    x.forEach((rackX, rack) => {
      for (let i = 0; i < perRack; i++) {
        position.set(rackX, y, z + i * spacing);
        matrix.compose(position, pointDown, scale);
        this.mesh.setMatrixAt(rack * perRack + i, matrix);
      }
    });
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.computeBoundingSphere();
    parent.add(this.mesh);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}
