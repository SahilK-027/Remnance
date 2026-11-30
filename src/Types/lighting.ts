import type * as THREE from 'three';

export interface Offset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KeyLightConfig {
  readonly distance: number;
  readonly minElevation: number;
  readonly shadowMapSize: number;
  readonly shadowRadius: number;
  readonly shadowCameraSize: number;
  readonly shadowCameraNear: number;
  readonly shadowCameraFar: number;
  readonly shadowBias: number;
  readonly shadowNormalBias: number;
  readonly shadowFloor: number;
  readonly shadowStrengthMin: number;
}

export interface SideLightConfig {
  readonly offset: Offset;
}

export interface HemisphereConfig {
  readonly intensityOfFill: number;
  readonly groundTint: number;
}

export interface LightingConfig {
  readonly key: KeyLightConfig;
  readonly fill: SideLightConfig;
  readonly back: SideLightConfig;
  readonly hemisphere: HemisphereConfig;
}

export interface ShadowParams {
  bias: number;
  normalBias: number;
  radius: number;
  size: number; // m, half the box side
  floor: number;
}

export interface KeyParams {
  distance: number;
  minElevation: number;
}

export interface LightingParams {
  readonly key: KeyParams;
  readonly shadow: ShadowParams;
}

export interface LightingUpdate {
  readonly sunDirection: THREE.Vector3;
  readonly sunVisible: boolean;
  readonly moonDirection: THREE.Vector3;
}
