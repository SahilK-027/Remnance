import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { SunTiming } from './dayNight';
import type { PlacementSet } from './placement';
import type { Season } from './seasons';
import type { FadeConfig } from './sky';

export type Palette = readonly [number, number, number, number, number, number]; // h, s, l of the wing, then of its markings

export interface ScareConfig {
  readonly radius: number;
  readonly rise: number;
  readonly fall: number;
  readonly height: number;
  readonly distance: number;
}

export interface SwarmConfig {
  readonly activeRadius: number;
  readonly unloadMargin: number;
  readonly minMove: number;
  readonly gridCellSize: number;
  readonly scare: ScareConfig;
}

export interface ButterfliesConfig extends SwarmConfig {
  readonly flapAngle: number;
  readonly lift: number;
  readonly hiddenSeasons: readonly Season[];
  readonly whiteSeasons: readonly Season[];
  readonly palettes: readonly Palette[];
  readonly whitePalettes: readonly Palette[];
}

export interface SwarmParams {
  visible: boolean;
  activeRadius: number;
  scareRadius: number;
  scareHeight: number;
  scareDistance: number;
}

export interface SwarmUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uTime: THREE.IUniform<number>;
  readonly uFade: THREE.IUniform<number>; // 0 hidden, 1 shown
  readonly uPlayerPosition: THREE.IUniform<THREE.Vector3>;
  readonly uScareHeight: THREE.IUniform<number>;
  readonly uScareDistance: THREE.IUniform<number>;
}

export interface SwarmAttribute {
  readonly name: string;
  readonly fields: readonly number[]; // placement columns packed into it, at most 4
}

export interface SwarmPath {
  readonly phase: number;
  readonly speed: number; // rad/s along the path
  readonly radius: number;
  readonly vertical: number;
}

export type SwarmMotion = (
  elapsed: number,
  path: SwarmPath,
  out: THREE.Vector3,
) => void;

export interface SwarmSetup {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  readonly uniforms: SwarmUniforms;
  readonly placement: PlacementSet; // rows start x, y, z of the flight centre
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
  readonly clusterField: number;
  readonly attributes: readonly SwarmAttribute[]; // the first one holds phase, speed, radius and height of the path, aFear (x) is added after these
  readonly motion: SwarmMotion; // matches the path in the swarm's vertex shader
  readonly config: SwarmConfig;
}

export interface FlashConfig {
  readonly rise: number;
  readonly hold: number;
  readonly fall: number;
}

export interface ShellConfig {
  readonly inflate: number;
  readonly sharpness: number;
  readonly intensity: number;
}

export interface HaloConfig {
  readonly size: number;
  readonly intensity: number;
  readonly fadeNear: number;
  readonly fadeFar: number;
}

export interface FirefliesConfig extends SwarmConfig {
  readonly scale: number;
  readonly flapAngle: number;
  readonly flapFrequency: number;
  readonly wingHinge: number;
  readonly coverAngle: number;
  readonly coverHinge: number;
  readonly lantern: readonly [number, number, number];
  readonly emissiveIntensity: number;
  readonly ember: number;
  readonly flash: FlashConfig;
  readonly glowColor: number;
  readonly selfLight: number;
  readonly selfLightReach: number;
  readonly bodyLift: number;
  readonly shell: ShellConfig;
  readonly halo: HaloConfig;
  readonly night: FadeConfig;
  readonly hiddenSeasons: readonly Season[];
}

export interface FireflyGlowParams {
  emissiveIntensity: number;
  selfLight: number;
  bodyLift: number;
  shellInflate: number;
  shellIntensity: number;
  haloSize: number;
  haloIntensity: number;
  ember: number;
}

export interface FireflyUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uFlapAngle: THREE.IUniform<number>;
  readonly uFlapFrequency: THREE.IUniform<number>;
  readonly uWingHinge: THREE.IUniform<number>;
  readonly uCoverAngle: THREE.IUniform<number>;
  readonly uCoverHinge: THREE.IUniform<number>;
  readonly uEmber: THREE.IUniform<number>;
  readonly uFlashRise: THREE.IUniform<number>;
  readonly uFlashHold: THREE.IUniform<number>;
  readonly uFlashFall: THREE.IUniform<number>;
  readonly uLanternOffset: THREE.IUniform<THREE.Vector3>;
  readonly uGlowColor: THREE.IUniform<THREE.Color>;
  readonly uSelfLight: THREE.IUniform<number>;
  readonly uSelfLightReach: THREE.IUniform<number>;
  readonly uBodyLift: THREE.IUniform<number>;
  readonly uShellInflate: THREE.IUniform<number>;
  readonly uShellSharpness: THREE.IUniform<number>;
  readonly uShellIntensity: THREE.IUniform<number>;
  readonly uHaloSize: THREE.IUniform<number>;
  readonly uHaloIntensity: THREE.IUniform<number>;
  readonly uFadeNear: THREE.IUniform<number>;
  readonly uFadeFar: THREE.IUniform<number>;
}

export interface FirefliesSetup {
  readonly model: GLTF;
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
  readonly timing: SunTiming;
}

export interface ButterfliesSetup {
  readonly model: GLTF;
  readonly placement: PlacementSet;
  readonly clusters: PlacementSet;
}

export interface ButterflyUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uFlapAngle: THREE.IUniform<number>;
  readonly uWingColors: THREE.IUniform<THREE.Vector3[]>; // h, s, l per palette
  readonly uMarkColors: THREE.IUniform<THREE.Vector3[]>;
}
