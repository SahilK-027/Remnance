import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type { AssetId } from './assets';
import type { PlacementSet, ScatterConfig } from './placement';

export interface MossConfig {
  readonly amount: number;
  readonly sharpness: number;
  readonly noiseScale: number;
  readonly detailScale: number;
  readonly colorDeep: number;
  readonly colorMid: number;
  readonly colorBright: number;
}

export interface RocksConfig {
  readonly models: readonly AssetId[];
  readonly scatter: ScatterConfig;
  readonly moss: MossConfig;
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
  readonly placement: PlacementSet;
  readonly physics: Physics;
}
