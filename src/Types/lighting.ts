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
