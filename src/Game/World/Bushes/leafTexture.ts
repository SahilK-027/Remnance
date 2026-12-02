import * as THREE from 'three';
import { LEAF_FIELD } from '../../../Config/placement';

export const LEAVES_PER_ROW = 512; // leaf texture is 1024 texels wide, two per leaf
const TEXELS_PER_LEAF = 2;
const CHANNELS = 4;

export function createLeafTexture(
  rows: Float32Array,
  fieldCount: number,
  palettes: Float32Array | null,
): THREE.DataTexture {
  const leafCount = rows.length / fieldCount;
  const width = LEAVES_PER_ROW * TEXELS_PER_LEAF;
  const height = Math.max(1, Math.ceil(leafCount / LEAVES_PER_ROW));
  const data = new Float32Array(width * height * CHANNELS);
  for (let leaf = 0; leaf < leafCount; leaf++) {
    const row = leaf * fieldCount;
    data.set(
      [
        rows[row + LEAF_FIELD.x] ?? 0,
        rows[row + LEAF_FIELD.y] ?? 0,
        rows[row + LEAF_FIELD.z] ?? 0,
        rows[row + LEAF_FIELD.size] ?? 0,
        rows[row + LEAF_FIELD.normalX] ?? 0,
        rows[row + LEAF_FIELD.normalY] ?? 0,
        rows[row + LEAF_FIELD.normalZ] ?? 0,
        palettes?.[leaf] ?? 0,
      ],
      leaf * TEXELS_PER_LEAF * CHANNELS,
    );
  }
  const texture = new THREE.DataTexture(
    data,
    width,
    height,
    THREE.RGBAFormat,
    THREE.FloatType,
  );
  texture.needsUpdate = true;
  return texture;
}
