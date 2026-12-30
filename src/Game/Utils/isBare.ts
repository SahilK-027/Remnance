import * as THREE from 'three';
import type { Drawable } from '../../Types/warmUp';

export function isBare(object: Drawable): boolean {
  if (object instanceof THREE.InstancedMesh) return object.count === 0;
  const { geometry } = object;
  return (
    geometry instanceof THREE.InstancedBufferGeometry &&
    geometry.instanceCount === 0
  );
}
