import type { TerrainConfig } from '../Types/terrain';

export const TERRAIN = {
  width: 1024,
  depth: 1024,
  resolution: 1024,
  segments: 1024,
  tilesPerAxis: 8,
  lod: {
    steps: [1, 2, 4, 8, 16], // use every Nth vertex; index = tiles away from the nearest full-detail tile
    edgeBand: 40, // metres from a neighbour tile before it turns full-res
    edgeHysteresis: 12, // extra metres before it drops back
    skirtDepth: 2, // metres the edge curtain hangs down to hide LOD cracks
  },
  color: 0x7a8f55,
  rockSlopeStart: 0.16, // 1 - normal.y
  rockSlopeEnd: 0.26, // 1 - normal.y
  islandRadius: 450, // m, land extent
  beachWidth: 55, // m, sand shelf inside the island radius
  beachSandHeight: 1.8, // m above water the sand shelf reaches
  beachGrassCut: 0.25, // sand share past which grass is cut
  rockBreakup: 0.03, // noise added to the slope before the rock test
} as const satisfies TerrainConfig;
