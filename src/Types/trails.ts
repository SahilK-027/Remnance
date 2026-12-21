import type * as THREE from 'three';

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
  heading: number; // rad, atan2(dz, dx) of the walk
  strength: number;
  shape: 'boot' | 'paw' | 'hoof';
  length: number; // m, half the paw's or hoof's length
  width: number; // m, half its width
  gait: number; // 0 at a walk or trot to 1 at a sprint
}

export interface HeightSampler {
  getHeight(x: number, z: number): number;
}

export interface SandPrintsSetup {
  readonly heightField: HeightSampler;
  readonly terrainUniforms: Record<string, THREE.IUniform>; // terrain and grass uniforms, shared by reference
}

export interface SnowCoverSetup {
  readonly heightField: HeightSampler;
  readonly heights: THREE.Texture;
  readonly heightSize: number;
  readonly terrainSize: number;
  readonly noise: THREE.Texture;
  readonly albedo: THREE.Texture;
  readonly normal: THREE.Texture;
  readonly ao: THREE.Texture;
  readonly snowMask: THREE.IUniform<THREE.Vector2>; // shared with the grass so both see one coverage
}

export interface TrailPatchSetup {
  readonly config: TrailPatchConfig;
  readonly material: THREE.Material;
  readonly uniforms: Record<string, THREE.IUniform>; // the material's own; trail uniforms are added in
  readonly accepts: (x: number, z: number) => boolean;
}
