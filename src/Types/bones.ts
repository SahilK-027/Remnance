import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type { AssetId } from './assets';
import type { PlacementSet } from './placement';

export interface SkeletonConfig {
  readonly name: string;
  readonly model: AssetId;
  readonly collider: AssetId;
}

export interface BonesConfig {
  readonly skeletons: readonly SkeletonConfig[];
  readonly colliders: BoneCollidersConfig;
  readonly look: BoneLookConfig;
  readonly visitGap: number;
  readonly ivyAlphaTest: number;
}

export interface BoneLookConfig {
  readonly color: number;
  readonly stain: number;
  readonly cavity: number;
  readonly dirt: number;
  readonly roughness: number;
  readonly grainScale: number;
  readonly aoStrength: number;
  readonly dirtHeight: number;
}

export interface BoneCollidersConfig {
  readonly minMove: number;
  readonly friction: number;
  readonly restitution: number;
}

export interface SkeletonSetup {
  readonly model: GLTF;
  readonly collider: GLTF;
}

export interface BonesSetup {
  readonly skeletons: readonly SkeletonSetup[];
  readonly placement: PlacementSet;
  readonly physics: Physics;
  readonly ivy: THREE.Texture;
}

export interface BonesEvents {
  visit: THREE.Vector3;
}

export interface BoneColliderShape {
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
  readonly matrix: THREE.Matrix4;
}
