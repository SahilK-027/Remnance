import type * as THREE from 'three';
import type { AimSight } from '../../../Types/archery';

const SPREAD = 0.012; // extra room per metre, so far animals are not harder to pick

export function sightGap(
  { origin, direction, reach }: AimSight,
  { x, y, z }: THREE.Vector3Like,
  radius: number,
): number {
  const dx = x - origin.x;
  const dy = y - origin.y;
  const dz = z - origin.z;
  const along = dx * direction.x + dy * direction.y + dz * direction.z;
  if (along < 0 || along > reach + radius) return Infinity;
  const gap = Math.sqrt(
    Math.max(0, dx * dx + dy * dy + dz * dz - along * along),
  );
  return gap <= radius + along * SPREAD ? gap : Infinity;
}
