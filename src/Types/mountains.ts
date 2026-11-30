import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface MountainSnowConfig {
  readonly coverage: number;
  readonly sharpness: number;
  readonly noiseScale: number;
  readonly detailRatio: number;
  readonly colorSnow: number;
  readonly colorSnowShadow: number;
  readonly colorRock: number;
  readonly colorRockDark: number;
}

export interface MountainHazeConfig {
  readonly followAtmosphere: boolean;
  readonly color: number;
  readonly horizonMix: number;
  readonly near: number;
  readonly far: number;
  readonly strength: number;
  readonly desaturate: number;
  readonly flatten: number;
  readonly warmColor: number;
  readonly warmth: number;
  readonly lowSunStart: number;
  readonly lowSunEnd: number;
  readonly bandStrength: number;
  readonly bandLow: number;
  readonly bandHigh: number;
}

export interface MountainsConfig {
  readonly renderOrder: number;
  readonly noiseSize: number;
  readonly snow: MountainSnowConfig;
  readonly haze: MountainHazeConfig;
}

export interface MountainsParams {
  coverage: number;
  sharpness: number;
  noiseScale: number;
  followAtmosphere: boolean;
  near: number;
  far: number;
  strength: number;
  desaturate: number;
  flatten: number;
  warmth: number;
  bandStrength: number;
  bandLow: number;
  bandHigh: number;
}

export interface MountainsSetup {
  readonly model: GLTF;
  readonly noise: ArrayBuffer;
}

export interface MountainsUpdate {
  readonly sunDirection: THREE.Vector3;
  readonly fogColor: THREE.Color;
  readonly horizonColor: THREE.Color;
}
