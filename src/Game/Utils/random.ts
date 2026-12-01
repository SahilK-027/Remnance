import type * as THREE from 'three';

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollRange(
  { min, range }: { readonly min: number; readonly range: number },
  random: () => number = Math.random,
): number {
  return min + random() * range;
}

export function randomConeDirection(
  direction: THREE.Vector3,
  spread: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  out.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
  const length = out.length() || 1;
  out.divideScalar(length).sub(direction).multiplyScalar(spread).add(direction);
  return out.divideScalar(out.length() || 1);
}
