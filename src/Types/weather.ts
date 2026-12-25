import type * as THREE from 'three';
import type Calendar from '../Game/World/Seasons/Calendar';
import type Seasons from '../Game/World/Seasons/Seasons';
import type HeightField from '../Game/World/Terrain/HeightField';
import type TerrainMaterial from '../Game/World/Terrain/TerrainMaterial';
import type SnowCover from '../Game/World/Trails/SnowCover';
import type Trees from '../Game/World/Trees/Trees';
import type Water from '../Game/World/Water/Water';
import type Wind from '../Game/World/Wind/Wind';
import type WindLines from '../Game/World/WindLines/WindLines';
import type { DayPreset } from './dayNight';
import type { Season } from './seasons';

export interface RandomRange {
  readonly min: number;
  readonly range: number;
}

export interface ShowerTimingConfig {
  readonly wait: RandomRange;
  readonly duration: RandomRange;
  readonly transitionSpeed: number;
}

export interface RainConfig extends ShowerTimingConfig {
  readonly maxCount: number;
  readonly radius: number;
  readonly fallSpeed: RandomRange;
  readonly startHeight: number;
  readonly streak: number;
  readonly brightness: RandomRange;
  readonly blueLift: number;
  readonly opacity: number;
  readonly peak: RandomRange; // drops at the shower's height
  readonly peakDurationOffset: number; // game h taken off the duration before scaling the peak
  readonly peakDurationScale: number; // game h of duration for the full peak range
  readonly respawnBelow: number;
  readonly respawnHeight: RandomRange;
  readonly keyMix: number;
  readonly lift: number;
  readonly maxChannel: number; // never pure white
  readonly minChannel: number;
  readonly windInfluence: number;
}

export interface SnowfallConfig extends ShowerTimingConfig {
  readonly maxCount: number;
  readonly radius: number;
  readonly fallSpeed: RandomRange;
  readonly startHeight: RandomRange;
  readonly size: number;
  readonly opacity: number;
  readonly renderOrder: number;
  readonly heavyChance: number;
  readonly heavyPeak: RandomRange;
  readonly lightPeak: RandomRange;
  readonly windDrift: number;
  readonly respawnBelow: number;
  readonly respawnHeight: RandomRange;
  readonly windInfluence: number;
  readonly nightLevel: number;
  readonly dayLuminance: readonly [number, number]; // fog luminance that reads as night, then day
  readonly referenceKeyIntensity: number;
  readonly keyMix: number;
}

export interface SplashesConfig {
  readonly maxParticles: number;
  readonly lifetime: number;
  readonly stepInterval: number;
  readonly radius: number;
  readonly count: RandomRange;
  readonly horizontalSpeed: RandomRange;
  readonly upwardSpeed: RandomRange;
  readonly lift: number;
  readonly scale: RandomRange;
  readonly maxScaleIntensity: number;
  readonly gravity: number;
  readonly drag: number;
  readonly landingIntensity: number;
  readonly sprintIntensity: number;
  readonly walkIntensity: number;
  readonly color: readonly [number, number, number];
}

export interface RainbowConfig {
  readonly startHour: number;
  readonly endHour: number;
  readonly chance: number;
  readonly lightFadeStart: number;
  readonly hazeMix: number;
  readonly horizonHaze: number;
  readonly rainDim: number;
  readonly fadeSpeed: number;
  readonly maxPerYear: number;
  readonly distance: number;
  readonly heightOffset: number;
  readonly radius: number;
  readonly arc: number;
  readonly segments: number;
  readonly thickness: number;
  readonly drop: number;
  readonly renderOrder: number;
  readonly depthDistance: number; // m, depth each vertex is pushed to along its view ray
  readonly shimmerSpeed: number;
  readonly duration: RandomRange;
  readonly minDuration: number; // game h
  readonly endMargin: number;
  readonly tintMix: number;
}

export interface BoltLayerConfig {
  readonly color: number;
  readonly thickness: number;
  readonly alpha: number;
}

export interface LightningConfig {
  readonly interval: RandomRange;
  readonly skyDistance: RandomRange;
  readonly spread: number;
  readonly skyThickness: number; // bolt width multiplier so a distant bolt still reads
  readonly strikeDuration: number;
  readonly fadeDuration: number;
  readonly tail: number;
  readonly spreadOut: number;
  readonly height: RandomRange;
  readonly roughness: RandomRange;
  readonly topJitter: number;
  readonly depth: number;
  readonly branchDepth: number;
  readonly roughnessDecay: number;
  readonly branches: RandomRange;
  readonly fork: RandomRange;
  readonly branchLength: RandomRange;
  readonly branchThickness: number;
  readonly branchAlpha: number;
  readonly branchRoughness: number;
  readonly layers: readonly BoltLayerConfig[];
}

export interface MistConfig {
  readonly radius: number;
  readonly exclusionRadius: number;
  readonly driftSpeed: number;
  readonly flowStrength: number;
  readonly flowRelax: number;
  readonly verticalSpeed: number;
  readonly fadeSpeed: number;
  readonly instanceFadeSpeed: number;
  readonly nearFadeStart: number;
  readonly nearFadeEnd: number;
  readonly edgeFadeStart: number;
  readonly forwardBias: number;
  readonly forwardBiasSmooth: number;
  readonly minScale: number;
  readonly maxScale: number;
  readonly planeSize: number;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly stretchX: number;
  readonly stretchY: number;
  readonly coverageGain: number;
  readonly hazeMatch: number;
  readonly skyMatch: number;
  readonly skyFade: number;
  readonly opacityScale: number;
  readonly meander: number;
  readonly meanderScale: number;
  readonly scrollRate: number;
  readonly rise: number; // plane widths per s, so mist seen along the wind still moves
  readonly bobAmplitude: number;
  readonly heightFollow: number;
  readonly referenceWindSpeed: number;
  readonly fallbackWindSpeed: number;
  readonly color: number;
  readonly renderOrder: number;
  readonly alphaTest: number;
}

export interface FallingLeavesConfig {
  readonly maxCount: number;
  readonly baseCount: number;
  readonly gustCount: number;
  readonly radius: number;
  readonly fallSpeed: number;
  readonly transitionSpeed: number;
  readonly emitterRefreshInterval: number;
  readonly maxEmitters: number;
  readonly perCanopyMax: number;
  readonly opacity: number;
  readonly sizeMin: number;
  readonly sizeVar: number;
  readonly settleLife: number;
  readonly waterSettleLife: number;
  readonly settleFade: number;
  readonly settleChance: number;
  readonly dwellMin: number;
  readonly dwellVar: number;
  readonly firstDwell: number;
  readonly renderOrder: number;
  readonly needleRamps: Readonly<Record<Season, readonly number[]>>;
  readonly burstCount: readonly [number, number];
  readonly burstPool: number;
  readonly burstSpread: number;
}

export interface WeatherConfig {
  readonly iceSpeed: number;
  readonly rain: RainConfig;
  readonly snowfall: SnowfallConfig;
  readonly fireDamp: {
    readonly rainFull: number; // rain intensity that damps a fire fully
    readonly snowFull: number;
    readonly snowShare: number;
  };
  readonly splashes: SplashesConfig;
  readonly rainbow: RainbowConfig;
  readonly lightning: LightningConfig;
  readonly mist: MistConfig;
  readonly fallingLeaves: FallingLeavesConfig;
}

export interface WeatherFrame {
  readonly focus: THREE.Vector3;
  readonly camera: THREE.Camera;
  readonly preset: DayPreset;
  readonly fogColor: THREE.Color;
  readonly hour: number;
  readonly delta: number;
}

export interface WeatherPlayer {
  readonly position: THREE.Vector3;
  readonly root: THREE.Object3D;
  readonly isGrounded: boolean;
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isJumping: boolean;
  readonly isAirborne: boolean;
}

export interface RainbowSave {
  readonly year: number;
  readonly count: number;
}

export interface MistSkyUniforms {
  readonly skyColor: THREE.IUniform<THREE.Color>;
  readonly horizonColor: THREE.IUniform<THREE.Color>;
}

export interface WeatherSystems {
  readonly calendar: Calendar;
  readonly seasons: Seasons;
  readonly heightField: HeightField;
  readonly trees: Trees;
  readonly water: Water;
  readonly terrainMaterial: TerrainMaterial;
  readonly wind: Wind;
  readonly windLines: WindLines;
  readonly snowCover: SnowCover;
  readonly mistTexture: THREE.Texture;
  readonly sky: MistSkyUniforms;
}

export interface LightningEvents {
  struck: number;
}
