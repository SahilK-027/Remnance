import * as THREE from 'three';

export function nightShare(
  hour: number,
  sunrise: number,
  sunset: number,
): number {
  const { smoothstep } = THREE.MathUtils;
  return Math.min(
    1,
    smoothstep(hour, sunset - 0.5, sunset + 1) +
      (1 - smoothstep(hour, sunrise - 1, sunrise + 0.5)),
  );
}
