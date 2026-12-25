import type * as THREE from 'three';

export function splinePoint(
  out: THREE.Vector3,
  before: THREE.Vector3,
  start: THREE.Vector3,
  end: THREE.Vector3,
  after: THREE.Vector3,
  share: number, // of the way from start to end
): void {
  const square = share * share;
  const cube = square * share;
  out
    .copy(before)
    .multiplyScalar((-cube + 2 * square - share) / 2)
    .addScaledVector(start, (3 * cube - 5 * square + 2) / 2)
    .addScaledVector(end, (-3 * cube + 4 * square + share) / 2)
    .addScaledVector(after, (cube - square) / 2);
}
