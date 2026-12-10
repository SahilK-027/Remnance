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
  readonly range: number; // added on top of min times a random 0 to 1
}

export interface ShowerTimingConfig {
  readonly wait: RandomRange; // game h before the next shower
  readonly duration: RandomRange; // game h
  readonly transitionSpeed: number; // particles per s added or removed
}

export interface RainConfig extends ShowerTimingConfig {
  readonly maxCount: number;
  readonly radius: number; // m, column side around Inyo
  readonly fallSpeed: RandomRange; // m/s
  readonly startHeight: number; // m, first fill spread above the origin
  readonly streak: number; // m
  readonly brightness: RandomRange;
  readonly blueLift: number;
  readonly opacity: number;
  readonly peak: RandomRange; // drops at the shower's height
  readonly peakDurationOffset: number; // game h taken off the duration before scaling the peak
  readonly peakDurationScale: number; // game h of duration for the full peak range
  readonly respawnBelow: number; // m under Inyo where a drop goes back up
  readonly respawnHeight: RandomRange; // m above Inyo
  readonly keyMix: number; // share of key-light hue over the haze
  readonly lift: number; // brighter than the haze it falls through
  readonly maxChannel: number; // never pure white
  readonly minChannel: number; // brightest channel never below this, at night
  readonly windInfluence: number;
}

export interface SnowfallConfig extends ShowerTimingConfig {
  readonly maxCount: number;
  readonly radius: number;
  readonly fallSpeed: RandomRange;
  readonly startHeight: RandomRange;
  readonly size: number; // m
  readonly opacity: number;
  readonly renderOrder: number;
  readonly heavyChance: number;
  readonly heavyPeak: RandomRange;
  readonly lightPeak: RandomRange;
  readonly windDrift: number; // share of wind velocity a flake follows
  readonly respawnBelow: number;
  readonly respawnHeight: RandomRange;
  readonly windInfluence: number;
  readonly nightLevel: number; // brightness floor at night
  readonly dayLuminance: readonly [number, number]; // fog luminance that reads as night, then day
  readonly referenceKeyIntensity: number;
  readonly keyMix: number;
}

export interface SplashesConfig {
  readonly maxParticles: number;
  readonly lifetime: number; // s
  readonly stepInterval: number; // s between footstep splashes
  readonly landingDelayInPlace: number; // s from jump to landing splash
  readonly landingDelayMoving: number;
  readonly radius: number; // m, droplet sphere
  readonly count: RandomRange; // droplets per splash at intensity 1
  readonly horizontalSpeed: RandomRange;
  readonly upwardSpeed: RandomRange;
  readonly lift: number; // m, footstep spawn above the feet
  readonly scale: RandomRange;
  readonly maxScaleIntensity: number;
  readonly gravity: number; // m/s²
  readonly drag: number; // horizontal speed kept per frame
  readonly landingIntensity: number;
  readonly sprintIntensity: number;
  readonly walkIntensity: number;
  readonly color: readonly [number, number, number];
}

export interface RainbowConfig {
  readonly startHour: number;
  readonly endHour: number;
  readonly chance: number;
  readonly lightFadeStart: number; // h, full brightness until here
  readonly hazeMix: number; // base blend toward fog colour
  readonly horizonHaze: number; // extra blend where the arc meets the horizon
  readonly rainDim: number; // alpha lost at full rain
  readonly fadeSpeed: number; // opacity per s
  readonly maxPerYear: number;
  readonly distance: number; // m ahead of the camera
  readonly heightOffset: number; // m, mesh origin against camera height
  readonly radius: number; // m
  readonly arc: number; // rad
  readonly segments: number;
  readonly thickness: number; // m
  readonly drop: number; // share of radius the arc centre sits below the origin
  readonly renderOrder: number;
  readonly depthDistance: number; // m, depth each vertex is pushed to along its view ray
  readonly shimmerSpeed: number;
  readonly duration: RandomRange; // game h
  readonly minDuration: number; // game h
  readonly endMargin: number; // game h kept before the window closes
  readonly tintMix: number; // share of the key light hue
}

export interface BoltLayerConfig {
  readonly color: number;
  readonly thickness: number; // m
  readonly alpha: number;
}

export interface LightningConfig {
  readonly interval: RandomRange; // s between strikes
  readonly skyDistance: RandomRange; // m from Inyo
  readonly spread: number; // rad, arc ahead of Inyo strikes land in
  readonly skyThickness: number; // bolt width multiplier so a distant bolt still reads
  readonly strikeDuration: number; // s
  readonly fadeDuration: number; // s
  readonly tail: number; // s kept after the fade
  readonly spreadOut: number; // outward drift while fading
  readonly height: RandomRange; // m
  readonly roughness: RandomRange;
  readonly topJitter: number; // m
  readonly depth: number; // fractal subdivisions of the main strand
  readonly branchDepth: number;
  readonly roughnessDecay: number; // per subdivision
  readonly branches: RandomRange;
  readonly fork: RandomRange; // share down the main strand
  readonly branchLength: RandomRange; // share of the remaining height
  readonly branchThickness: number;
  readonly branchAlpha: number;
  readonly branchRoughness: number;
  readonly layers: readonly BoltLayerConfig[]; // outer glow to core
}

export interface MistConfig {
  readonly radius: number; // m, used until a season phase sets one
  readonly exclusionRadius: number; // m, first spread keeps clear of Inyo
  readonly driftSpeed: number; // m/s at light wind
  readonly flowStrength: number;
  readonly flowRelax: number; // velocity relaxation per s
  readonly verticalSpeed: number;
  readonly fadeSpeed: number; // opacity per s
  readonly instanceFadeSpeed: number; // per s
  readonly nearFadeStart: number; // m view depth, fully dissolved
  readonly nearFadeEnd: number; // m view depth, full opacity
  readonly edgeFadeStart: number; // share of radius where planes melt out
  readonly forwardBias: number; // share of radius the field sits ahead of the camera
  readonly forwardBiasSmooth: number; // per s
  readonly minScale: number;
  readonly maxScale: number;
  readonly planeSize: number; // m
  readonly minHeight: number; // m above ground
  readonly maxHeight: number;
  readonly stretchX: number;
  readonly stretchY: number;
  readonly coverageGain: number;
  readonly hazeMatch: number; // share toward the live fog colour
  readonly skyMatch: number; // share toward the sky gradient behind it
  readonly skyFade: number; // alpha kept against open sky
  readonly opacityScale: number;
  readonly meander: number; // rad, heading swing of the stream
  readonly meanderScale: number; // 1/m
  readonly scrollRate: number; // plane widths per s
  readonly rise: number; // plane widths per s, so mist seen along the wind still moves
  readonly bobAmplitude: number; // m
  readonly heightFollow: number; // per s
  readonly referenceWindSpeed: number; // m/s that counts as full wind
  readonly fallbackWindSpeed: number;
  readonly color: number;
  readonly renderOrder: number;
  readonly alphaTest: number;
}

export interface FallingLeavesConfig {
  readonly maxCount: number;
  readonly baseCount: number; // calm air
  readonly gustCount: number; // full wind and gust
  readonly radius: number; // m
  readonly fallSpeed: number; // m/s
  readonly transitionSpeed: number; // leaves per s
  readonly emitterRefreshInterval: number; // s
  readonly maxEmitters: number;
  readonly perCanopyMax: number;
  readonly opacity: number;
  readonly sizeMin: number;
  readonly sizeVar: number;
  readonly settleLife: number; // s on land
  readonly waterSettleLife: number; // s on water
  readonly settleFade: number; // s
  readonly settleChance: number;
  readonly dwellMin: number; // s before a retired leaf falls again
  readonly dwellVar: number;
  readonly firstDwell: number; // s, staggers the first fall
  readonly renderOrder: number;
  readonly needleRamps: Readonly<Record<Season, readonly number[]>>;
  readonly burstCount: readonly [number, number];
  readonly burstPool: number;
  readonly burstSpread: number;
}

export interface WeatherConfig {
  readonly iceSpeed: number; // ice ratio per s
  readonly rain: RainConfig;
  readonly snowfall: SnowfallConfig;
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
  readonly root: THREE.Object3D; // turned by facing yaw
  readonly isGrounded: boolean;
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isJumping: boolean;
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
  struck: number; // m from the focus
}
