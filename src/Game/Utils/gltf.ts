import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export function meshesOf(model: GLTF): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  model.scene.updateMatrixWorld(true);
  model.scene.traverse((child) => {
    if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
  });
  return meshes;
}

export function firstGeometry(model: GLTF): THREE.BufferGeometry {
  const mesh = model.scene.getObjectByProperty('isMesh', true);
  if (!(mesh instanceof THREE.Mesh)) throw new Error('The model holds no mesh');
  return mesh.geometry as THREE.BufferGeometry;
}
