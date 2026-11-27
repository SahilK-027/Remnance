import type * as THREE from 'three';

export interface Offset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KeyLightConfig {
  readonly color: number;
  readonly intensity: number;
  readonly orbitRadius: number;
  readonly orbitHeight: number;
  readonly shadowMapSize: number;
  readonly shadowRadius: number;
  readonly shadowCameraSize: number;
  readonly shadowCameraNear: number;
  readonly shadowCameraFar: number;
  readonly shadowBias: number;
  readonly shadowNormalBias: number;
}

export interface SideLightConfig {
  readonly color: number;
  readonly intensity: number;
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

export interface LightParams {
  readonly color: THREE.Color;
  intensity: number;
}

export interface KeyLightParams extends LightParams {
  orbitAngle: number; // rad
  orbitRadius: number;
  orbitHeight: number;
}

export interface ShadowParams {
  bias: number;
  normalBias: number;
  radius: number;
  size: number; // m, half the box side
}

export interface LightingParams {
  readonly key: KeyLightParams;
  readonly shadow: ShadowParams;
  readonly fill: LightParams;
  readonly back: LightParams;
}
