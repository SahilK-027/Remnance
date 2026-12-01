import type * as THREE from 'three';

export function raySphere(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  length: number,
  centre: THREE.Vector3,
  radius: number,
): number {
  const offsetX = origin.x - centre.x;
  const offsetY = origin.y - centre.y;
  const offsetZ = origin.z - centre.z;
  const along =
    offsetX * direction.x + offsetY * direction.y + offsetZ * direction.z;
  const outside =
    offsetX * offsetX + offsetY * offsetY + offsetZ * offsetZ - radius * radius;
  if (outside <= 0) return 0;
  const discriminant = along * along - outside;
  if (discriminant < 0) return -1;
  const distance = -along - Math.sqrt(discriminant);
  return distance >= 0 && distance <= length ? distance : -1;
}
