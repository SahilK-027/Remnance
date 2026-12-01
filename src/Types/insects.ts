import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { SunTiming } from './dayNight';
import type { PlacementSet } from './placement';
import type { Season } from './seasons';
import type { FadeConfig } from './sky';

export type Palette = readonly [number, number, number, number, number, number]; // h, s, l of the wing, then of its markings

export interface ScareConfig {
  readonly radius: number; // m
  readonly rise: number; // per s
  readonly fall: number; // per s
  readonly height: number; // m
  readonly distance: number; // m
}

export interface SwarmConfig {
  readonly activeRadius: number; // m
  readonly unloadMargin: number; // m
  readonly minMove: number; // m
  readonly gridCellSize: number; // m
  readonly scare: ScareConfig;
}

export interface ButterfliesConfig extends SwarmConfig {
  readonly flapAngle: number; // rad
  readonly lift: number; // share of its own colour added as glow, keeps shaded sides bright
  readonly hiddenSeasons: readonly Season[];
  readonly whiteSeasons: readonly Season[];
  readonly palettes: readonly Palette[];
  readonly whitePalettes: readonly Palette[];
}

export interface SwarmParams {
  visible: boolean;
  activeRadius: number; // m
  scareRadius: number; // m
  scareHeight: number; // m
  scareDistance: number; // m
}

export interface SwarmUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uTime: THREE.IUniform<number>; // s
  readonly uFade: THREE.IUniform<number>; // 0 hidden, 1 shown
  readonly uPlayerPosition: THREE.IUniform<THREE.Vector3>;
  readonly uScareHeight: THREE.IUniform<number>; // m
  readonly uScareDistance: THREE.IUniform<number>; // m
}

export interface SwarmAttribute {
  readonly name: string;
  readonly fields: readonly number[]; // placement columns packed into it, at most 4
}

export interface SwarmSetup {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  readonly uniforms: SwarmUniforms;
  readonly placement: PlacementSet; // rows start x, y, z of the flight centre
  readonly clusters: PlacementSet; // one row per cluster: centre x, z
  readonly clusterField: number;
  readonly attributes: readonly SwarmAttribute[]; // aFear (x) is added after these
  readonly config: SwarmConfig;
}

export interface FlashConfig {
  readonly rise: number; // s
  readonly hold: number; // s
  readonly fall: number; // s
}

export interface ShellConfig {
  readonly inflate: number; // m
  readonly sharpness: number;
  readonly intensity: number;
}

export interface HaloConfig {
  readonly size: number; // m
  readonly intensity: number;
  readonly fadeNear: number; // m
  readonly fadeFar: number; // m
}

export interface FirefliesConfig extends SwarmConfig {
  readonly scale: number;
  readonly flapAngle: number; // rad
  readonly flapFrequency: number; // rad/s
  readonly wingHinge: number; // model units
  readonly coverAngle: number; // rad
  readonly coverHinge: number; // model units
  readonly lantern: readonly [number, number, number]; // model units
  readonly emissiveIntensity: number;
  readonly ember: number;
  readonly flash: FlashConfig;
  readonly glowColor: number;
  readonly selfLight: number;
  readonly selfLightReach: number; // m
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
  shellInflate: number; // m
  shellIntensity: number;
  haloSize: number; // m
  haloIntensity: number;
  ember: number;
}

export interface FireflyUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uFlapAngle: THREE.IUniform<number>; // rad
  readonly uFlapFrequency: THREE.IUniform<number>; // rad/s
  readonly uWingHinge: THREE.IUniform<number>; // m
  readonly uCoverAngle: THREE.IUniform<number>; // rad
  readonly uCoverHinge: THREE.IUniform<number>; // m
  readonly uEmber: THREE.IUniform<number>;
  readonly uFlashRise: THREE.IUniform<number>; // s
  readonly uFlashHold: THREE.IUniform<number>; // s
  readonly uFlashFall: THREE.IUniform<number>; // s
  readonly uLanternOffset: THREE.IUniform<THREE.Vector3>; // m
  readonly uGlowColor: THREE.IUniform<THREE.Color>;
  readonly uSelfLight: THREE.IUniform<number>;
  readonly uSelfLightReach: THREE.IUniform<number>; // m
  readonly uBodyLift: THREE.IUniform<number>;
  readonly uShellInflate: THREE.IUniform<number>; // m
  readonly uShellSharpness: THREE.IUniform<number>;
  readonly uShellIntensity: THREE.IUniform<number>;
  readonly uHaloSize: THREE.IUniform<number>; // m
  readonly uHaloIntensity: THREE.IUniform<number>;
  readonly uFadeNear: THREE.IUniform<number>; // m
  readonly uFadeFar: THREE.IUniform<number>; // m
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
  readonly uFlapAngle: THREE.IUniform<number>; // rad
  readonly uWingColors: THREE.IUniform<THREE.Vector3[]>; // h, s, l per palette
  readonly uMarkColors: THREE.IUniform<THREE.Vector3[]>;
}
