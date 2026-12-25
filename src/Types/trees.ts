import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type TreeClusters from '../Game/World/Trees/TreeClusters';
import type TreeCrowns from '../Game/World/Trees/TreeCrowns';
import type { AssetId } from './assets';
import type { BurnUniforms, CrownShape } from './fire';
import type { PlacementSet } from './placement';
import type { Season } from './seasons';

export interface TreeTypeConfig {
  readonly models: readonly [AssetId, AssetId, AssetId];
  readonly textures: Readonly<Record<Season, AssetId>> | null;
  readonly leafEmitter: boolean;
  readonly crown: CrownShape; // how its leaves catch and carry fire
  readonly windStrengthMult: number;
  readonly colliderWidth: number;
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
  readonly speedToAngle: number;
}

export interface TreeGrowConfig {
  readonly fadeDrop: number;
}

export interface TreeCollidersConfig {
  readonly halfHeight: number;
  readonly nearRadius: number;
  readonly budget: number;
  readonly friction: number;
  readonly restitution: number;
}

export interface TreeLevelRingsConfig {
  readonly colors: readonly number[];
  readonly halfWidth: number;
  readonly height: number;
  readonly opacity: number;
}

export interface TreesConfig {
  readonly crownReach: number;
  readonly crownHitShare: number;
  readonly crownProbeSize: number;
  readonly types: readonly TreeTypeConfig[];
  readonly streaming: TreeStreamingConfig;
  readonly levels: TreeLevelsConfig;
  readonly wind: TreeWindConfig;
  readonly grow: TreeGrowConfig;
  readonly colliders: TreeCollidersConfig;
  readonly levelRings: TreeLevelRingsConfig;
  readonly leafAlphaTest: number;
}

export interface TreesParams {
  radiusGround: number;
  radiusPeak: number;
  near: number;
  far: number;
  cull: boolean;
}

export interface TreeSharedUniforms extends BurnUniforms {
  readonly uGrowTime: THREE.IUniform<number>;
  readonly uWindTime: THREE.IUniform<number>;
  readonly uWindStrength: THREE.IUniform<number>;
  readonly uWindDirection: THREE.IUniform<THREE.Vector2>;
  readonly uSeasonBlend: THREE.IUniform<number>;
}

export interface TreeShaderSetup {
  readonly uniforms: TreeSharedUniforms;
  readonly windStrengthMult: number | null; // null on levels that don't sway
}

export interface TreeModelSetup {
  readonly model: GLTF;
  readonly textures: Readonly<Record<Season, THREE.Texture>> | null;
  readonly leafEmitter: boolean;
}

export interface TreeTypeSetup {
  readonly levels: readonly TreeModelSetup[]; // full, mid, far detail
  readonly windStrengthMult: number;
  readonly colliderWidth: number;
}

export interface TreesSetup {
  readonly types: readonly TreeTypeSetup[];
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
  readonly crowns: TreeCrowns;
  readonly burn: BurnUniforms;
  readonly physics: Physics;
}

export interface TreeCollidersSetup {
  readonly physics: Physics;
  readonly placement: PlacementSet;
  readonly clusters: TreeClusters;
  readonly widths: readonly number[];
}
