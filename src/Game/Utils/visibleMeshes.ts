import type * as THREE from 'three';
import type { Drawable } from '../../Types/warmUp';
import { isDrawable } from './isDrawable';

export function visibleMeshes(root: THREE.Object3D): Drawable[] {
  const meshes: Drawable[] = [];
  root.traverseVisible((object) => {
    if (isDrawable(object)) meshes.push(object);
  });
  return meshes;
}
