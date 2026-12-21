import type * as THREE from 'three';
import type { FluidVeilConfig } from './shrines';

interface RollRange {
  readonly min: number;
  readonly range: number; // added at most
}

export interface WaterDetailConfig {
  readonly size: number;
  readonly segments: number;
  readonly amplitude: number;
  readonly noiseScale: number;
  readonly speed: number;
  readonly fadeStart: number;
  readonly fadeEnd: number;
  readonly forwardBias: number;
  readonly forwardBiasSmoothing: number;
}

export interface WaterSurfaceConfig {
  readonly ratio: number;
  readonly scale: number;
  readonly speed: number;
  readonly threshold: number;
  readonly width: number;
  readonly opacity: number;
  readonly color: number;
}

export interface WaterReflectionConfig {
  readonly enabled: boolean;
  readonly scale: number;
  readonly minCssScale: number;
  readonly samples: number;
  readonly updateEvery: number;
  readonly maxDistance: number;
  readonly clipBias: number;
  readonly maskCells: number;
  readonly viewMargin: number;
  readonly strength: number;
  readonly fresnelPower: number;
  readonly fresnelMin: number;
  readonly distortion: number;
  readonly shoreFade: number;
}

export interface WaterNormalsConfig {
  readonly scale: number;
  readonly speed: number;
  readonly strength: number;
}

export interface WaterGlitterConfig {
  readonly intensity: number;
  readonly moonIntensity: number;
  readonly threshold: number;
  readonly softness: number;
  readonly sheen: number;
  readonly sunColor: number;
  readonly moonColor: number;
  readonly riseStart: number;
  readonly riseEnd: number;
}

export interface WaterRipplesConfig {
  readonly ratio: number;
  readonly noiseScale1: number;
  readonly noiseScale2: number;
  readonly noiseSpeed1: number;
  readonly noiseSpeed2: number;
  readonly noiseMix1: number;
  readonly noiseMix2: number;
  readonly noiseDepthInfluence: number;
  readonly frequency: number;
  readonly innerEdge: number;
  readonly outerEdge: number;
  readonly breakupMin: number;
  readonly breakupMax: number;
  readonly depthFade: number;
  readonly opacity: number;
  readonly shoreMaskThreshold: number;
  readonly discardThreshold: number;
  readonly contactPart: number;
  readonly contactLag: number;
}

export interface WaterToonRipplesConfig {
  readonly regionSize: number;
  readonly targetSize: number;
  readonly waveSpeed: number;
  readonly rippleLife: number;
  readonly sliceBand: number;
  readonly contactOffset: number;
  readonly contactWidth: number;
  readonly contactTravel: number;
  readonly contactSpeed: number;
  readonly contactBreak: number;
  readonly ringCount: number;
  readonly speed: number;
  readonly ringWidth: number;
  readonly breakupThreshold: number;
  readonly breakupScale: number;
  readonly fleckOpacity: number;
  readonly opacity: number;
  readonly color: number;
}

export interface WaterlineConfig {
  readonly color: number;
  readonly width: number;
  readonly intensity: number;
  readonly glow: number;
  readonly wobbleAmplitude: number;
  readonly wobbleFrequency: number;
  readonly wobbleSpeed: number;
  readonly foamSharpness: number;
}

export interface UnderwaterConfig {
  readonly tint: number;
  readonly darkness: number;
  readonly transition: number;
  readonly veil: FluidVeilConfig; // screen murk while the camera is under the surface
  readonly nightLight: number;
}

export interface WaterSplashesConfig {
  readonly noiseFrequency: number;
  readonly timeFrequency: number;
  readonly edgeAttenuationLow: number;
  readonly edgeAttenuationHigh: number;
  readonly thickness: number;
}

export interface WaterIceConfig {
  readonly color: number;
  readonly rimColor: number;
  readonly rimWidth: number;
  readonly mottle: number;
  readonly cellSize: number;
  readonly shelfDepth: number;
  readonly floeReach: number;
  readonly density: number;
}

export interface SprayBurst {
  readonly x: number;
  readonly z: number;
  readonly carryX: number; // m/s every drop is thrown along
  readonly carryZ: number;
  readonly strength: number; // 1 is a hard splash
}

export interface WaterSprayConfig {
  readonly maxDrops: number;
  readonly color: number;
  readonly opacity: number;
  readonly count: RollRange;
  readonly outward: RollRange;
  readonly upward: RollRange;
  readonly size: RollRange;
  readonly streak: number;
  readonly spread: number;
  readonly gravity: number;
}

export interface WaterConfig {
  readonly level: number;
  readonly seaFloor: number;
  readonly color: number;
  readonly opacity: number;
  readonly colorDeep: number;
  readonly opacityDeep: number;
  readonly colorDepthMax: number;
  readonly detail: WaterDetailConfig;
  readonly surface: WaterSurfaceConfig;
  readonly reflection: WaterReflectionConfig;
  readonly normals: WaterNormalsConfig;
  readonly glitter: WaterGlitterConfig;
  readonly ripples: WaterRipplesConfig;
  readonly toonRipples: WaterToonRipplesConfig;
  readonly waterline: WaterlineConfig;
  readonly spray: WaterSprayConfig;
  readonly underwater: UnderwaterConfig;
  readonly splashes: WaterSplashesConfig;
  readonly ice: WaterIceConfig;
}

export interface WaterGlitterParams {
  intensity: number;
  moonIntensity: number;
}

export interface ToonRippleParams {
  waveSpeed: number;
  rippleLife: number;
}

export interface WaterReflectionParams {
  enabled: boolean;
  scale: number;
  minCssScale: number;
  updateEvery: number;
  maxDistance: number;
}

export interface WaterReflectionSetup {
  readonly scene: THREE.Scene;
  readonly heights: Float32Array; // world height per terrain mesh vertex
  readonly heightSize: number; // vertices per side
  readonly starsOpacity: THREE.IUniform<number>;
  readonly fogViewInverse: THREE.Matrix4;
  readonly horizonColor: THREE.Color;
}

export interface ToonRipplesSetup {
  readonly scene: THREE.Scene;
  readonly noise: THREE.Texture;
}

export interface WaterSetup {
  readonly noise: THREE.Texture;
  readonly heights: THREE.Texture; // world height per terrain mesh vertex
  readonly heightSize: number; // texels per side
  readonly reflection: WaterReflectionSetup;
  readonly time: THREE.IUniform<number>; // shared with the lakebed
  readonly skyColor: THREE.Color;
  readonly horizonColor: THREE.Color;
}

export interface WaterUpdate {
  readonly focus: THREE.Vector3;
  readonly camera: THREE.Camera;
  readonly delta: number;
  readonly sunDirection: THREE.Vector3;
  readonly moonDirection: THREE.Vector3;
  readonly moonOpacity: number;
  readonly rain: number; // 0 to 1, rain intensity dimming the glitter
  readonly fogColor: THREE.Color; // current day-phase fog colour, sets how lit the underwater veil is
  readonly bloodMoon: boolean; // red night, dims the mirror and warms the moon path
}
