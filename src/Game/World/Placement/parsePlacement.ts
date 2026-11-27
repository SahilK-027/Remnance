import type { PlacementSet } from '../../../Types/placement';

const VERSION = 1;
const FIXED_HEADER_WORDS = 3;

export function parsePlacement(buffer: ArrayBuffer): PlacementSet {
  const fixed = new Uint32Array(buffer, 0, FIXED_HEADER_WORDS);
  const [version = 0, typeCount = 0, fieldCount = 0] = fixed;
  if (version !== VERSION) {
    throw new Error(
      `Placement version ${String(version)}, expected ${String(VERSION)}`,
    );
  }

  const counts = new Uint32Array(buffer, FIXED_HEADER_WORDS * 4, typeCount);
  const types: Float32Array[] = [];
  let offset = (FIXED_HEADER_WORDS + typeCount) * 4;
  for (const count of counts) {
    const length = count * fieldCount;
    types.push(new Float32Array(buffer, offset, length));
    offset += length * 4;
  }
  return { fieldCount, types };
}
