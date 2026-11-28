import * as THREE from 'three';
import { PHYSICS } from '../../../Config/physics';

export function createColliderViewMaterial(): THREE.MeshBasicMaterial {
  const { color, opacity } = PHYSICS.colliderView;
  return new THREE.MeshBasicMaterial({
    color,
    wireframe: true,
    transparent: true,
    opacity,
  });
}
