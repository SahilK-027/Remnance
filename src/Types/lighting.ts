export interface Offset {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KeyLightConfig {
  readonly orbitRadius: number;
  readonly orbitHeight: number;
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
  readonly intensityOfKey: number;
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
  orbitRadius: number;
  orbitHeight: number;
}

export interface LightingParams {
  readonly key: KeyParams;
  readonly shadow: ShadowParams;
}
