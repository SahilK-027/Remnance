import type * as THREE from 'three';
import type { BurnUniforms } from './fire';
import type { PlacementSet } from './placement';

export interface BushColorsConfig {
  readonly shadow: number;
  readonly mid: number;
  readonly highlight: number;
}

export interface BushesConfig {
  readonly lift: number;
  readonly activeRadius: number;
  readonly farRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly shadowRadius: number;
  readonly shadowStep: number;
  readonly colors: BushColorsConfig;
  readonly light: {
    readonly middle: number;
    readonly sky: number;
    readonly sun: number;
    readonly card: number;
    readonly variety: number;
  };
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
  readonly leaves: PackedLeaves; // 20 per bush, in bush order
  readonly burn: BurnUniforms;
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
  activeRadius: number;
  readonly colors: BushColors;
  colorVariation: number;
  variationTiling: number;
  breezeScale: number;
  squallScale: number;
  pushRadius: number;
  pushStrength: number;
  velocitySmoothing: number;
}

export interface BushLeafMaterialSetup {
  readonly params: BushesParams;
  readonly leafTexture: THREE.Texture;
  readonly leavesPerRow: number;
  readonly burn: BurnUniforms;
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
  readonly uLeafLight: THREE.IUniform<THREE.Vector4>; // middle, sky, sun, card
  readonly uLeafVariety: THREE.IUniform<number>;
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
  readonly uPlayerVelocity: THREE.IUniform<THREE.Vector2>;
  readonly uPlayerRadius: THREE.IUniform<number>;
  readonly uPlayerBendStrength: THREE.IUniform<number>;
}

export interface PackedLeaves {
  readonly count: number;
  readonly points: Int8Array; // 7 bytes per leaf: point x, y, z and normal x, y, z over 127
  readonly sizes: Uint8Array; // same bytes, the 7th of each leaf is size over 255
}

export interface LeafParents {
  readonly centers: Float32Array;
  readonly scales: Float32Array; // x, y, z per bush or crown
  readonly leavesPerParent: number;
}
