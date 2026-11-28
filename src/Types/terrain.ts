export interface TerrainLodConfig {
  readonly steps: readonly number[];
  readonly edgeBand: number;
  readonly edgeHysteresis: number;
  readonly skirtDepth: number;
}

export interface TerrainConfig {
  readonly width: number;
  readonly depth: number;
  readonly resolution: number;
  readonly segments: number;
  readonly tilesPerAxis: number;
  readonly lod: TerrainLodConfig;
  readonly color: number;
  readonly rockSlopeStart: number;
  readonly rockSlopeEnd: number;
  readonly islandRadius: number;
  readonly beachWidth: number;
  readonly beachSandHeight: number;
  readonly beachGrassCut: number;
  readonly rockBreakup: number;
}

export interface TileBounds {
  readonly col0: number;
  readonly row0: number;
  readonly span: number;
}
