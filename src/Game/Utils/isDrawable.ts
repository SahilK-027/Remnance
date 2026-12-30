import * as THREE from 'three';
import type { Drawable } from '../../Types/warmUp';

export function isDrawable(object: THREE.Object3D): object is Drawable {
  return (
    object instanceof THREE.Mesh ||
    object instanceof THREE.Points ||
    object instanceof THREE.Line ||
    object instanceof THREE.Sprite
  );
}
