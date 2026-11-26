import type { TerrainConfig } from '../Types/terrain';

export const TERRAIN = {
  width: 1024,
  depth: 1024,
  resolution: 1024,
  segments: 1024,
  meshStep: 2, // vertex stride of the single mesh until tiles and LOD
  color: 0x7a8f55,
} as const satisfies TerrainConfig;
