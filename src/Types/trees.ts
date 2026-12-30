import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type TreeBends from '../Game/World/Trees/TreeBends';
import type TreeClusters from '../Game/World/Trees/TreeClusters';
import type TreeCrowns from '../Game/World/Trees/TreeCrowns';
import type TreeTrunks from '../Game/World/Trees/TreeTrunks';
import type { AssetId } from './assets';
import type { BurnUniforms, CrownShape } from './fire';
import type { PlacementSet } from './placement';
import type { Season } from './seasons';

export interface ToneRamp {
  readonly colors: readonly [number, number, number];
  readonly stops: readonly [number, number, number];
}

export interface ToneDetail {
  readonly middle: number;
  readonly strength: number;
}

export interface SeasonTones {
  readonly leaves: ToneRamp;
  readonly bark: ToneRamp;
}

export type TreeTones = Readonly<Record<Season, SeasonTones>>;

export interface TreeToneConfig {
  readonly texture: AssetId;
  readonly seasons: TreeTones;
}

export interface TreeTypeConfig {
  readonly models: readonly [AssetId, AssetId, AssetId];
  readonly textures: Readonly<Record<Season, AssetId>> | null;
  readonly bark: Readonly<Record<Season, AssetId>> | null; // a trunk with its own sheets, told from leaves by texture coordinate
  readonly tone: TreeToneConfig | null;
  readonly bends: AssetId | null; // how each tree of this type leans
  readonly leafEmitter: boolean;
  readonly crown: CrownShape; // how its leaves catch and carry fire
  readonly windStrengthMult: number;
}

export interface TreeStreamingConfig {
  readonly radiusGround: number;
  readonly radiusPeak: number;
  readonly radiusFar: number;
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

export interface TreeBendConfig {
  readonly crownFrom: number;
  readonly root: number;
  readonly footHeight: number;
}

export interface TreeGrowConfig {
  readonly fadeDrop: number;
}

export interface TreeCollidersConfig {
  readonly fitHeight: number;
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
  readonly bend: TreeBendConfig;
  readonly grow: TreeGrowConfig;
  readonly colliders: TreeCollidersConfig;
  readonly levelRings: TreeLevelRingsConfig;
  readonly leafAlphaTest: number;
  readonly barkAnisotropy: number;
  readonly toneDetail: Readonly<Record<keyof SeasonTones, ToneDetail>>;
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
  readonly bends: TreeBends | null;
}

export interface TreeToneSetup {
  readonly texture: THREE.Texture;
  readonly seasons: TreeTones;
}

export interface TreeToneUniforms {
  readonly uToneFrom: THREE.IUniform<THREE.Color[]>;
  readonly uToneTo: THREE.IUniform<THREE.Color[]>;
  readonly uToneFromStops: THREE.IUniform<THREE.Vector3>;
  readonly uToneToStops: THREE.IUniform<THREE.Vector3>;
  readonly uToneDetail: THREE.IUniform<THREE.Vector2>;
}

export interface TreeModelSetup {
  readonly model: GLTF;
  readonly textures: Readonly<Record<Season, THREE.Texture>> | null;
  readonly bark: Readonly<Record<Season, THREE.Texture>> | null;
  readonly tone: TreeToneSetup | null;
  readonly leafEmitter: boolean;
}

export interface TreeTypeSetup {
  readonly levels: readonly TreeModelSetup[]; // full, mid, far detail
  readonly bends: PlacementSet | null; // one row per tree
  readonly windStrengthMult: number;
}

export interface TreesSetup {
  readonly types: readonly TreeTypeSetup[];
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
  readonly crowns: TreeCrowns;
  readonly burn: BurnUniforms;
  readonly physics: Physics;
}

export interface TreeSwaySetup {
  readonly rows: Float32Array; // one tree type of the placement
  readonly fieldCount: number;
  readonly bends: TreeBends | null;
  readonly height: number; // of the whole model
  readonly strength: number;
  readonly uniforms: TreeSharedUniforms;
}

export interface TrunkRing {
  readonly x: number; // from the tree's own middle, before its yaw
  readonly z: number;
  readonly radius: number;
}

export interface TreeCollidersSetup {
  readonly physics: Physics;
  readonly placement: PlacementSet;
  readonly clusters: TreeClusters;
  readonly trunks: TreeTrunks;
  readonly bends: readonly (TreeBends | null)[]; // per tree type
}
