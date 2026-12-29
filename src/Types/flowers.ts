import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetId } from './assets';
import type { BurnUniforms } from './fire';
import type { PlacementSet } from './placement';

export interface FlowerTypeConfig {
  readonly model: AssetId;
  readonly windStrengthMult: number;
}

export interface FlowersConfig {
  readonly types: readonly FlowerTypeConfig[];
  readonly activeRadius: number;
  readonly farRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly speedToAngle: number;
}

export interface FlowerTypeSetup {
  readonly model: GLTF;
  readonly windStrengthMult: number;
}

export interface FlowersSetup {
  readonly burn: BurnUniforms;
  readonly types: readonly FlowerTypeSetup[];
  readonly placement: PlacementSet; // one row per flower: x, y, z, yaw, scale, cluster; y is the drawn centre
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
}

export interface FlowersParams {
  activeRadius: number;
  readonly windStrengthMults: number[];
}

export interface FlowerWindUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uWindTime: THREE.IUniform<number>;
  readonly uWindStrength: THREE.IUniform<number>;
  readonly uWindDirection: THREE.IUniform<THREE.Vector2>;
}
