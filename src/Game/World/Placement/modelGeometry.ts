import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEPT_ATTRIBUTES = ['position', 'normal', 'uv'];

export function collectMeshes(model: GLTF, skip?: RegExp): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  model.scene.updateWorldMatrix(true, true);
  model.scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (skip?.test(child.name)) return;
    meshes.push(child as THREE.Mesh);
  });
  return meshes;
}

export function mergeCentered(
  meshes: readonly THREE.Mesh[],
  materialIndices: readonly number[],
  shift?: THREE.Vector3,
  extraAttributes: readonly string[] = [],
): THREE.BufferGeometry {
  const kept = [...KEPT_ATTRIBUTES, ...extraAttributes];
  const parts = meshes.map((mesh) => preparePart(mesh, kept));
  if (!parts.every((part) => part.hasAttribute('uv'))) {
    for (const part of parts) part.deleteAttribute('uv');
  }
  const merged = mergeGeometries(parts, true);
  for (const part of parts) part.dispose();

  merged.groups.forEach((group, i) => {
    group.materialIndex = materialIndices[i] ?? 0;
  });
  merged.computeBoundingBox();
  const center = new THREE.Vector3();
  merged.boundingBox?.getCenter(center);
  merged.translate(0, -center.y, 0);
  shift?.set(0, -center.y, 0);
  merged.computeBoundingBox();
  return merged;
}

function preparePart(
  mesh: THREE.Mesh,
  kept: readonly string[],
): THREE.BufferGeometry {
  const part = mesh.geometry.clone();
  part.applyMatrix4(mesh.matrixWorld);
  for (const name of Object.keys(part.attributes)) {
    if (!kept.includes(name)) part.deleteAttribute(name);
  }
  if (!part.index) {
    const count = part.getAttribute('position').count;
    part.setIndex([...Array(count).keys()]);
  }
  if (!part.hasAttribute('normal')) part.computeVertexNormals();
  return part;
}
