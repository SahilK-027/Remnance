import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetId } from './assets';
import type { GrassUniforms } from './grass';
import type { PlacementSet } from './placement';

export type GroundCoverKindName =
  | 'daisy'
  | 'carpet'
  | 'herb'
  | 'leafy'
  | 'fern';

export interface GroundCoverColorsConfig {
  readonly stem: number;
  readonly petalA: number;
  readonly petalB: number;
  readonly petalC: number;
  readonly petalD: number;
  readonly center: number;
}

export interface GroundCoverKindConfig {
  readonly model: AssetId;
  readonly define: string;
  readonly needsForest: boolean; // grows only where forest cover is non-zero
  readonly deepOnly: boolean; // skipped unless deep forest is within reach of the grass centre
  readonly show: number;
  readonly patch: readonly [number, number, number, number];
  readonly zone: readonly [number, number, number];
  readonly patchOffset: readonly [number, number];
  readonly colorNoise: number;
  readonly sway: number;
  readonly fitGrass: number;
  readonly fitAdd: number;
  readonly petalMix: number;
  readonly colors: GroundCoverColorsConfig;
}

export interface GroundCoverConfig {
  readonly tileSize: number;
  readonly fadeRadius: number;
  readonly pushRadius: number;
  readonly deepForestThreshold: number;
  readonly kinds: Readonly<Record<GroundCoverKindName, GroundCoverKindConfig>>;
}

export interface GroundCoverSetup {
  readonly models: Readonly<Record<GroundCoverKindName, GLTF>>;
  readonly placement: PlacementSet; // one set per shape, kind-major: offset x, z, seed x, y, z, w, sorted by seed x
  readonly grassUniforms: GrassUniforms;
  readonly forestCover: Uint8Array; // rgba per cell: canopy, tree proximity, deep forest, ground height
  readonly forestCoverSize: number; // cells across the island
}

export interface GroundCoverColors {
  readonly stem: THREE.Color;
  readonly petalA: THREE.Color;
  readonly petalB: THREE.Color;
  readonly petalC: THREE.Color;
  readonly petalD: THREE.Color;
  readonly center: THREE.Color;
}

export interface GroundCoverKindParams {
  show: number;
  sway: number;
  readonly colors: GroundCoverColors;
}

export interface GroundCoverParams {
  fadeRadius: number; // m
  pushRadius: number; // m
  readonly kinds: Record<GroundCoverKindName, GroundCoverKindParams>;
}
