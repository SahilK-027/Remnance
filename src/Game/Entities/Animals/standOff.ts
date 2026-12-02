import type * as THREE from 'three';
import type HeightField from '../../World/Terrain/HeightField';

export function standOff(
  animals: readonly { readonly x: number; readonly z: number }[],
  from: THREE.Vector3,
  distance: number,
  heightField: HeightField,
  out: THREE.Vector3,
): boolean {
  let best: { readonly x: number; readonly z: number } | null = null;
  let bestSquared = Infinity;
  for (const animal of animals) {
    const squared = (animal.x - from.x) ** 2 + (animal.z - from.z) ** 2;
    if (squared >= bestSquared) continue;
    best = animal;
    bestSquared = squared;
  }
  if (!best) return false;
  const gap = Math.sqrt(bestSquared) || 1;
  out.x = best.x + ((from.x - best.x) / gap) * distance;
  out.z = best.z + ((from.z - best.z) / gap) * distance;
  out.y = heightField.getHeight(out.x, out.z);
  return true;
}
