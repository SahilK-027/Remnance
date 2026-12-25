import type * as THREE from 'three';
import type { FoeSpot } from '../../../Types/wolves';

interface Flier {
  readonly position: THREE.Vector3;
}

export function nearestFlier<T extends Flier>(
  fliers: Iterable<T>,
  from: THREE.Vector3,
  within: number,
  keep: number,
  last: FoeSpot | null,
): T | null {
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const flier of fliers) {
    const distance = flier.position.distanceTo(from);
    if (distance > within) continue;
    const rank = distance - (flier.position === last ? keep : 0);
    if (rank >= bestDistance) continue;
    bestDistance = rank;
    best = flier;
  }
  return best;
}
