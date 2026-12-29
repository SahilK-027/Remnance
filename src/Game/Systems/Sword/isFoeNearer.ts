import type { FoeLook, FoeSpot } from '../../../Types/wolves';

export function isFoeNearer(
  { x, z }: FoeLook,
  first: FoeSpot | null,
  second: FoeSpot,
): boolean {
  if (!first) return false;
  const reach = Math.hypot(first.x - x, first.z - z);
  return reach < Math.hypot(second.x - x, second.z - z);
}
