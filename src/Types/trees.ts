import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetId } from './assets';
import type { PlacementSet } from './placement';

export interface TreeTypeConfig {
  readonly models: readonly [AssetId, AssetId, AssetId];
  readonly texture: AssetId | null;
  readonly leafEmitter: boolean;
  readonly windStrengthMult: number;
}

export interface TreeStreamingConfig {
  readonly radiusGround: number;
  readonly radiusPeak: number;
  readonly revealHeight: readonly [number, number];
  readonly radiusStep: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly cellSize: number;
}

export interface TreeLevelsConfig {
  readonly near: number;
  readonly far: number;
  readonly hysteresis: number;
  readonly cullMargin: number;
}

export interface TreeWindConfig {
  readonly speed: number;
  readonly direction: readonly [number, number];
  readonly speedToAngle: number;
  readonly timeWrap: number;
}

export interface TreeGrowConfig {
  readonly fadeDrop: number;
}

export interface TreesConfig {
  readonly types: readonly TreeTypeConfig[];
  readonly streaming: TreeStreamingConfig;
  readonly levels: TreeLevelsConfig;
  readonly wind: TreeWindConfig;
  readonly grow: TreeGrowConfig;
  readonly leafAlphaTest: number;
}

export interface TreesParams {
  radiusGround: number;
  radiusPeak: number;
  near: number;
  far: number;
  cull: boolean;
  windSpeed: number;
}

export interface TreeSharedUniforms {
  readonly uGrowTime: THREE.IUniform<number>;
  readonly uWindTime: THREE.IUniform<number>;
  readonly uWindStrength: THREE.IUniform<number>;
  readonly uWindDirection: THREE.IUniform<THREE.Vector2>;
}

export interface TreeShaderSetup {
  readonly uniforms: TreeSharedUniforms;
  readonly windStrengthMult: number | null; // null on levels that don't sway
}

export interface TreeModelSetup {
  readonly model: GLTF;
  readonly texture: THREE.Texture | null;
  readonly leafEmitter: boolean;
}

export interface TreeTypeSetup {
  readonly levels: readonly TreeModelSetup[]; // full, mid, far detail
  readonly windStrengthMult: number;
}

export interface TreesSetup {
  readonly types: readonly TreeTypeSetup[];
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
}
