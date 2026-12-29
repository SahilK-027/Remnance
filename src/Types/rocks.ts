import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { AssetId } from './assets';
import type { PlacementSet, ScatterConfig } from './placement';
import type { Season } from './seasons';

export interface MossConfig {
  readonly amount: number;
  readonly sharpness: number;
  readonly noiseScale: number;
  readonly detailScale: number;
  readonly colorDeep: number;
  readonly colorMid: number;
  readonly colorBright: number;
  readonly season: Readonly<Record<Season, MossSeasonConfig>>;
}

export interface MossSeasonConfig {
  readonly tint: readonly [number, number, number];
  readonly ice: number;
}

export interface RocksConfig {
  readonly models: readonly AssetId[];
  readonly scatter: ScatterConfig;
  readonly farRadius: number;
  readonly colliders: RockCollidersConfig;
  readonly moss: MossConfig;
}

export interface RockCollidersConfig {
  readonly cellSize: number;
  readonly nearRadius: number;
  readonly budget: number;
  readonly friction: number;
  readonly restitution: number;
  readonly fallbackRadius: number;
}

export interface MossParams {
  amount: number;
  sharpness: number;
  noiseScale: number;
  detailScale: number;
}

export interface RocksParams {
  activeRadius: number;
  readonly moss: MossParams;
}

export interface RocksSetup {
  readonly models: readonly GLTF[];
  readonly texture: THREE.Texture;
  readonly paintDark: THREE.IUniform; // the ground paint, shared so the moss follows the seasons
  readonly paintLight: THREE.IUniform;
  readonly placement: PlacementSet;
  readonly physics: Physics;
  readonly heightField: HeightField;
}
