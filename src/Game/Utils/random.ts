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

export function randomBetween(from: number, to: number): number {
  return from + (to - from) * Math.random();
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

export function pickRandom<T>(
  items: readonly T[],
  random: () => number = Math.random,
): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error('Cannot pick from an empty list');
  return item;
}

export function pickWeighted<T extends { readonly weight: number }>(
  items: readonly T[],
  random: () => number = Math.random,
): T {
  let total = 0;
  for (const item of items) total += item.weight;
  let roll = random() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  const first = items[0];
  if (first === undefined) throw new Error('Cannot pick from an empty list');
  return first;
}

export function shuffle<T>(
  items: T[],
  random: () => number = Math.random,
): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const swap = items[i] as T;
    items[i] = items[j] as T;
    items[j] = swap;
  }
  return items;
}
