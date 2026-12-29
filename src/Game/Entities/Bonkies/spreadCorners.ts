import type * as THREE from 'three';

const DIRECTIONS = 10;
const GOLDEN_ANGLE = 2.39996;

export function spreadCorners(
  positions: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
  vertices: Iterable<number>,
): number[] {
  const candidates = [...vertices];
  const corners = new Set<number>();
  for (let i = 0; i < DIRECTIONS; i++) {
    const y = 1 - (2 * (i + 0.5)) / DIRECTIONS;
    const across = Math.sqrt(1 - y * y);
    const x = Math.cos(i * GOLDEN_ANGLE) * across;
    const z = Math.sin(i * GOLDEN_ANGLE) * across;
    let farthest = -Infinity;
    let corner = -1;
    for (const vertex of candidates) {
      const reach =
        positions.getX(vertex) * x +
        positions.getY(vertex) * y +
        positions.getZ(vertex) * z;
      if (reach <= farthest) continue;
      farthest = reach;
      corner = vertex;
    }
    if (corner >= 0) corners.add(corner);
  }
  return [...corners];
}
