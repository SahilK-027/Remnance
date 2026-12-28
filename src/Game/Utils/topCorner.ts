import * as THREE from 'three';

export function topCorner(
  corners: ArrayLike<number>,
  rotation: THREE.Quaternion,
): number {
  const corner = new THREE.Vector3();
  let top = -Infinity;
  for (let i = 0; i + 2 < corners.length; i += 3) {
    corner.set(corners[i] ?? 0, corners[i + 1] ?? 0, corners[i + 2] ?? 0);
    top = Math.max(top, corner.applyQuaternion(rotation).y);
  }
  return top;
}
