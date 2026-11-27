import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetId } from './assets';
import type { PlacementSet } from './placement';

export interface TreeTypeConfig {
  readonly model: AssetId;
  readonly texture: AssetId | null;
  readonly leafEmitter: boolean;
}

export interface TreeStreamingConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly cellSize: number;
}

export interface TreesConfig {
  readonly types: readonly TreeTypeConfig[];
  readonly streaming: TreeStreamingConfig;
  readonly leafAlphaTest: number;
}

export interface TreesParams {
  activeRadius: number;
}

export interface TreeModelSetup {
  readonly model: GLTF;
  readonly texture: THREE.Texture | null;
  readonly leafEmitter: boolean;
}

export interface TreesSetup {
  readonly types: readonly TreeModelSetup[];
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
}
