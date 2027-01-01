import type * as THREE from 'three';
import type { SeaWavesUniforms } from './water';

export interface TerrainLodConfig {
  readonly steps: readonly number[];
  readonly edgeBand: number;
  readonly edgeHysteresis: number;
  readonly skirtDepth: number;
  readonly reflectionStep: number;
  readonly reflectionTilesPerAxis: number;
}

export interface TerrainMaterialConfig {
  readonly dirtColorDamp: number;
  readonly dirtColorDry: number;
  readonly dirtStrength: number;
  readonly dirt: {
    readonly blotchScale: number;
    readonly midScale: number;
    readonly grainScale: number;
    readonly grain: number;
    readonly damp: number;
    readonly rim: number;
    readonly stoneCell: number;
    readonly stoneDensity: number;
    readonly stoneClusterScale: number;
    readonly stoneClusterThreshold: number;
    readonly stoneColor: number;
  };
  readonly rockColorDark: number;
  readonly rockColorLight: number;
  readonly shoreRockCut: number;
  readonly cliff: {
    readonly tiling: number;
    readonly colorStrength: number;
    readonly normalStrength: number;
    readonly aoStrength: number;
  };
  readonly sandColorDark: number;
  readonly sandColorLight: number;
  readonly sand: {
    readonly tiling: number;
    readonly colorStrength: number;
    readonly normalStrength: number;
    readonly aoStrength: number;
    readonly depthFade: number;
  };
  readonly shoreDistanceRange: number;
  readonly underwaterShallow: number;
  readonly underwaterDeep: number;
  readonly underwaterDepthRange: number;
  readonly waterlineBlend: number;
  readonly bed: {
    readonly stoneStrength: number;
    readonly stoneCell: number;
    readonly stoneDensity: number;
    readonly stoneFadeStart: number;
    readonly stoneFadeEnd: number;
    readonly refraction: number;
    readonly timeRate: number;
  };
  readonly wetness: {
    readonly scale: number;
    readonly threshold: number;
    readonly darken: number;
    readonly specular: number;
    readonly shininess: number;
    readonly saturation: number;
    readonly rimPower: number;
  };
}

export interface TerrainMaterialSetup {
  readonly sea: SeaWavesUniforms;
  readonly grassUniforms: Record<string, THREE.IUniform>;
  readonly cliffAlbedo: THREE.Texture;
  readonly cliffNormal: THREE.Texture;
  readonly cliffAo: THREE.Texture;
  readonly sandAlbedo: THREE.Texture;
  readonly sandNormal: THREE.Texture;
  readonly sandAo: THREE.Texture;
  readonly shoreDistance: ArrayBuffer; // r8, one texel per height cell
  readonly cliffs: Uint8Array; // of the sea map: share of cliff on the shore nearby
  readonly mounds: Uint8Array; // slopes of the snow mounds along x and z
}

export interface TerrainConfig {
  readonly width: number;
  readonly depth: number;
  readonly resolution: number;
  readonly segments: number;
  readonly maxHeight: number;
  readonly tilesPerAxis: number;
  readonly lod: TerrainLodConfig;
  readonly rockSlopeStart: number;
  readonly rockSlopeEnd: number;
  readonly islandRadius: number;
  readonly beachWidth: number;
  readonly beachSandHeight: number;
  readonly beachGrassCut: number;
  readonly rockBreakup: number;
  readonly material: TerrainMaterialConfig;
}

export interface TileBounds {
  readonly col0: number;
  readonly row0: number;
  readonly span: number;
}
