import type * as THREE from 'three';
import type { Drawable } from '../../Types/warmUp';
import { isDrawable } from './isDrawable';

export function allMeshes(root: THREE.Object3D): Drawable[] {
  const meshes: Drawable[] = [];
  root.traverse((object) => {
    if (isDrawable(object)) meshes.push(object);
  });
  return meshes;
}
