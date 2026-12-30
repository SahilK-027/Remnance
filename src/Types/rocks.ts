import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { AssetId } from './assets';
import type { PlacementSet, ScatterConfig } from './placement';
import type { Season } from './seasons';

export interface MossConfig {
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
  readonly mossAnisotropy: number;
  readonly moss: MossConfig; // the bones wear it; stones only take its ice
}

export interface RockCollidersConfig {
  readonly cellSize: number;
  readonly nearRadius: number;
  readonly budget: number;
  readonly friction: number;
  readonly restitution: number;
  readonly fallbackRadius: number;
}

export interface RocksParams {
  activeRadius: number;
}

export interface RocksSetup {
  readonly models: readonly GLTF[];
  readonly texture: THREE.Texture;
  readonly mossPaint: THREE.Texture; // data, not a picture: where moss grows on each stone model
  readonly paintDark: THREE.IUniform; // the ground paint, shared so the moss follows the seasons
  readonly paintLight: THREE.IUniform;
  readonly placement: PlacementSet;
  readonly physics: Physics;
  readonly heightField: HeightField;
}
