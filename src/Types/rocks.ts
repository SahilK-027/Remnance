import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Physics/Physics';
import type { AssetId } from './assets';
import type { PlacementSet, ScatterConfig } from './placement';

export interface RocksConfig {
  readonly models: readonly AssetId[];
  readonly scatter: ScatterConfig;
}

export interface RocksSetup {
  readonly models: readonly GLTF[];
  readonly texture: THREE.Texture;
  readonly placement: PlacementSet;
  readonly physics: Physics;
}
