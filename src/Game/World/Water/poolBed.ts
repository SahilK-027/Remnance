import * as THREE from 'three';
import { POOL_WATER } from '../../../Config/poolWater';
import type { PoolBed, PoolPart, PoolShape } from '../../../Types/poolWater';

const MARGIN = 1; // m of map past the outline

function softest(a: number, b: number): number {
  const { corner } = POOL_WATER.rings;
  const share = Math.max(corner - Math.abs(a - b), 0) / corner;
  return Math.min(a, b) - (share * share * corner) / 4;
}

function outside(part: PoolPart, x: number, z: number): number {
  const awayX = Math.abs(x - part.x);
  const awayZ = Math.abs(z - part.z);
  if ('radius' in part) return Math.hypot(awayX, awayZ) - part.radius;
  const overX = awayX - part.halfX;
  const overZ = awayZ - part.halfZ;
  return (
    Math.hypot(Math.max(overX, 0), Math.max(overZ, 0)) +
    Math.min(Math.max(overX, overZ), 0)
  );
}

export function isInPool(shape: PoolShape, x: number, z: number): boolean {
  return outside(shape.outline, x, z) < 0;
}

function inside(part: PoolPart, x: number, z: number): number {
  if ('radius' in part) return -outside(part, x, z);
  return softest(
    part.halfX - Math.abs(x - part.x),
    part.halfZ - Math.abs(z - part.z),
  );
}

function fromWall(
  { outline, solids }: PoolShape,
  x: number,
  z: number,
): number {
  return solids.reduce(
    (gap, solid) => softest(gap, outside(solid, x, z)),
    inside(outline, x, z),
  );
}

export function createPoolBed(shape: PoolShape): PoolBed {
  const { outline, texel } = shape;
  const half =
    'radius' in outline
      ? outline.radius
      : Math.max(outline.halfX, outline.halfZ);
  const texels = Math.ceil(((half + MARGIN) * 2) / texel);
  const size = texels * texel;
  const heights = new Uint16Array(texels * texels);
  for (let row = 0; row < texels; row++)
    for (let col = 0; col < texels; col++) {
      const x = outline.x + (col + 0.5) * texel - size / 2;
      const z = outline.z + (row + 0.5) * texel - size / 2;
      heights[row * texels + col] = THREE.DataUtils.toHalfFloat(
        -fromWall(shape, x, z) * POOL_WATER.slope,
      );
    }
  const texture = new THREE.DataTexture(
    heights,
    texels,
    texels,
    THREE.RedFormat,
    THREE.HalfFloatType,
  );
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return { texture, x: outline.x, z: outline.z, size, texels };
}
