import type * as THREE from 'three';
import type { PlacementSet } from './placement';

export interface BushColorsConfig {
  readonly shadow: number;
  readonly mid: number;
  readonly highlight: number;
}

export interface BushesConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly colors: BushColorsConfig;
  readonly colorVariation: number;
  readonly variationTiling: number;
  readonly wind: BushWindConfig;
  readonly push: BushPushConfig;
}

export interface BushWindConfig {
  readonly breezeScale: number;
  readonly squallScale: number;
}

export interface BushPushConfig {
  readonly radius: number;
  readonly strength: number;
  readonly velocitySmoothing: number;
}

export interface BushesSetup {
  readonly placement: PlacementSet; // one row per bush: x, groundY, z, scale x, y, z, cluster
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
  readonly leaves: PlacementSet; // one row per leaf: x, y, z, normal x, y, z, roll, size
  readonly leafMask: THREE.Texture;
  readonly variationMask: THREE.Texture;
  readonly lightDirection: THREE.Vector3;
}

export interface BushColors {
  readonly shadow: THREE.Color;
  readonly mid: THREE.Color;
  readonly highlight: THREE.Color;
}

export interface BushesParams {
  activeRadius: number; // m
  readonly colors: BushColors;
  colorVariation: number;
  variationTiling: number;
  breezeScale: number;
  squallScale: number;
  pushRadius: number; // m
  pushStrength: number;
  velocitySmoothing: number;
}

export interface BushLeafMaterialSetup {
  readonly params: BushesParams;
  readonly leafTexture: THREE.Texture;
  readonly leavesPerRow: number;
  readonly leafMask: THREE.Texture;
  readonly variationMask: THREE.Texture;
  readonly lightDirection: THREE.Vector3;
}

export interface BushLeafUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uLeaves: THREE.IUniform<THREE.Texture>;
  readonly uGrowTime: THREE.IUniform<number>;
  readonly uLeafMask: THREE.IUniform<THREE.Texture>;
  readonly uVariationMask: THREE.IUniform<THREE.Texture>;
  readonly uTerrainSize: THREE.IUniform<number>;
  readonly uVariationTiling: THREE.IUniform<number>;
  readonly uColorVariation: THREE.IUniform<number>;
  readonly uLightDirection: THREE.IUniform<THREE.Vector3>;
  readonly uShadowColor: THREE.IUniform<THREE.Color>;
  readonly uMidColor: THREE.IUniform<THREE.Color>;
  readonly uHighlightColor: THREE.IUniform<THREE.Color>;
  readonly uWindDirection: THREE.IUniform<THREE.Vector2>;
  readonly uWindSpeed: THREE.IUniform<number>;
  readonly uWindPhase: THREE.IUniform<number>;
  readonly uWindGust: THREE.IUniform<number>;
  readonly uBreezeScale: THREE.IUniform<number>;
  readonly uSquallScale: THREE.IUniform<number>;
  readonly uPlayerPosition: THREE.IUniform<THREE.Vector3>;
  readonly uPlayerVelocity: THREE.IUniform<THREE.Vector2>; // m/s, smoothed
  readonly uPlayerRadius: THREE.IUniform<number>;
  readonly uPlayerBendStrength: THREE.IUniform<number>;
}
