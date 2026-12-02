import { LEAF_FIELD } from '../../../Config/placement';
import type { LeafParents, PackedLeaves } from '../../../Types/bushes';

const VERSION = 1;
const HEADER_BYTES = 12;
const BYTES_PER_LEAF = 7; // point x, y, z, normal x, y, z as int8, size as uint8
const SIGNED_STEPS = 127;
const SIZE_STEPS = 255;
const SIZE_RANGE = 0.5; // m of random size on top of the parent's smallest scale
export const LEAF_ROW_FIELDS = 8; // unpacked rows: x, y, z, normal x, y, z, unused roll, size

export function parsePackedLeaves(buffer: ArrayBuffer): PackedLeaves {
  const [version = 0, count = 0, stride = 0] = new Uint32Array(buffer, 0, 3);
  if (version !== VERSION || stride !== BYTES_PER_LEAF) {
    throw new Error(
      `Packed leaves version ${String(version)}, stride ${String(stride)}`,
    );
  }
  return {
    count,
    points: new Int8Array(buffer, HEADER_BYTES, count * BYTES_PER_LEAF),
    sizes: new Uint8Array(buffer, HEADER_BYTES, count * BYTES_PER_LEAF),
  };
}

export function unpackLeaves(
  { count, points, sizes }: PackedLeaves,
  { centers, scales, leavesPerParent }: LeafParents,
): Float32Array {
  const rows = new Float32Array(count * LEAF_ROW_FIELDS);
  const signed = (index: number): number => (points[index] ?? 0) / SIGNED_STEPS;
  for (let leaf = 0; leaf < count; leaf++) {
    const parent = Math.floor(leaf / leavesPerParent) * 3;
    const packed = leaf * BYTES_PER_LEAF;
    const row = leaf * LEAF_ROW_FIELDS;
    const scaleX = scales[parent] ?? 0;
    const scaleY = scales[parent + 1] ?? 0;
    const scaleZ = scales[parent + 2] ?? 0;
    rows[row + LEAF_FIELD.x] = (centers[parent] ?? 0) + signed(packed) * scaleX;
    rows[row + LEAF_FIELD.y] =
      (centers[parent + 1] ?? 0) + signed(packed + 1) * scaleY;
    rows[row + LEAF_FIELD.z] =
      (centers[parent + 2] ?? 0) + signed(packed + 2) * scaleZ;
    rows[row + LEAF_FIELD.normalX] = signed(packed + 3);
    rows[row + LEAF_FIELD.normalY] = signed(packed + 4);
    rows[row + LEAF_FIELD.normalZ] = signed(packed + 5);
    rows[row + LEAF_FIELD.size] =
      ((sizes[packed + 6] ?? 0) / SIZE_STEPS) * SIZE_RANGE +
      Math.min(scaleX, scaleY, scaleZ);
  }
  return rows;
}
