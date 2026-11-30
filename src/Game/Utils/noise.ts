function hash(cell: number, seed: number): number {
  const value = Math.sin(cell * 127.1 + seed * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function valueNoise(x: number, seed: number): number {
  const cell = Math.floor(x);
  const fraction = x - cell;
  const eased = fraction * fraction * (3 - 2 * fraction);
  const start = hash(cell, seed);
  return start + (hash(cell + 1, seed) - start) * eased;
}

export function signedNoise(x: number, seed: number): number {
  return (
    (valueNoise(x, seed) * 0.67 +
      valueNoise(x * 2.13 + 7.1, seed + 13) * 0.33) *
      2 -
    1
  );
}
