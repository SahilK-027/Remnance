import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { AssetId } from './assets';
import type { PlacementSet } from './placement';

export interface FlowerTypeConfig {
  readonly model: AssetId;
  readonly windStrengthMult: number;
}

export interface FlowersConfig {
  readonly types: readonly FlowerTypeConfig[];
  readonly activeRadius: number;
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
  readonly types: readonly FlowerTypeSetup[];
  readonly placement: PlacementSet; // one row per flower: x, y, z, yaw, scale, cluster; y is the drawn centre
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
}

export interface FlowersParams {
  activeRadius: number; // m
  windSpeed: number; // m/s
  readonly windStrengthMults: number[]; // per type
}

export interface FlowerWindUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uWindTime: THREE.IUniform<number>; // s, wrapped at WIND.timeWrap
  readonly uWindStrength: THREE.IUniform<number>; // rad
  readonly uWindDirection: THREE.IUniform<THREE.Vector2>;
}
