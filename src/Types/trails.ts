import type * as THREE from 'three';
import type { VillageFloorUniforms } from './villages';

export interface TrailPatchConfig {
  readonly patchSize: number;
  readonly segments: number;
  readonly trailResolution: number;
  readonly footprintLength: number;
  readonly footprintWidth: number;
  readonly footOffset: number;
  readonly stepDistance: number;
  readonly footprintDepth: number;
  readonly rimHeight: number;
  readonly rimWidth: number;
  readonly rimStrength: number;
  readonly normalStrength: number;
  readonly maxFootprints: number;
  readonly fadeDuration: number;
  readonly fadeTickInterval: number;
}

export interface SandPrintsConfig extends TrailPatchConfig {
  readonly enabled: boolean;
  readonly lift: number;
  readonly printDarken: number;
  readonly maxHeightAboveWater: number;
}

export interface SnowMoundsConfig {
  readonly size: number;
  readonly heightSteps: number;
  readonly steepest: number;
  readonly strength: number;
  readonly reach: readonly [number, number];
}

export type SnowSurface = 'ground' | 'cover' | 'grass';

export interface SnowLightSetup {
  readonly shoreMap: THREE.IUniform<THREE.Texture>; // carries the slopes of the mounds
  readonly winter: THREE.IUniform<number>;
}

export interface SnowCoverConfig extends TrailPatchConfig {
  readonly maxSlope: number;
  readonly baseThickness: number;
  readonly noiseScale: number;
  readonly noiseAmplitude: number;
  readonly coverageScale: number;
  readonly coverageThreshold: number;
  readonly color: number;
  readonly emissiveLift: number;
  readonly sparkle: number;
  readonly textureTiling: number;
  readonly textureNormalStrength: number;
  readonly textureAoStrength: number;
  readonly fadeSpeed: number;
  readonly forwardBias: number;
  readonly forwardBiasEase: number;
  readonly maxHeight: number;
  readonly geometryPrintMix: number;
  readonly bumpStrength: number;
  readonly trailDarkness: number;
  readonly trailTint: number;
  readonly minPrintOpacity: number;
  readonly minPrintAboveWater: number;
}

export interface Footprint {
  x: number;
  z: number;
  heading: number;
  strength: number;
  shape: 'boot' | 'paw' | 'hoof';
  length: number;
  width: number;
  gait: number; // 0 at a walk or trot to 1 at a sprint
}

export interface HeightSampler {
  getHeight(x: number, z: number): number;
}

export interface SandPrintsSetup {
  readonly heightField: HeightSampler;
  readonly terrainUniforms: Record<string, THREE.IUniform>;
}

export type SnowLift = (x: number, z: number) => number; // how far the snow raises what lies there

export interface SnowFieldSetup {
  readonly heightField: HeightSampler;
  readonly noise: THREE.Texture;
  readonly snowMask: THREE.IUniform<THREE.Vector2>; // shared with the grass so both see one coverage
  readonly isFloor: (x: number, z: number) => boolean;
}

export interface SnowCoverSetup extends SnowFieldSetup {
  readonly heights: THREE.Texture;
  readonly heightSize: number;
  readonly terrainSize: number;
  readonly albedo: THREE.Texture;
  readonly normal: THREE.Texture;
  readonly ao: THREE.Texture;
  readonly floors: VillageFloorUniforms;
}

export interface TrailPatchSetup {
  readonly config: TrailPatchConfig;
  readonly material: THREE.Material;
  readonly uniforms: Record<string, THREE.IUniform>;
  readonly accepts: (x: number, z: number) => boolean;
}
