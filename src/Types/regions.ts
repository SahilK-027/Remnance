import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { ScatterConfig } from './placement';

export interface RegionPoint {
  readonly x: number;
  readonly z: number;
}

export interface RegionPair {
  readonly a: number;
  readonly b: number;
  readonly key: string; // "a-b", a < b
}

export interface RegionSegments {
  readonly count: number;
  readonly ends: Float32Array; // x1, z1, x2, z2 per segment
  readonly pairs: Uint8Array; // pair index per segment, or REGIONS.outerPair / mixedPair
}

export interface RegionsSave {
  readonly seed: number;
  readonly sequence: readonly number[]; // unlock order, first is the start region
  readonly unlockedCount: number; // regions of the sequence open, from 1
  readonly finished: boolean; // last shrine woken
  readonly nagShown?: boolean; // the skipped-claim toast has shown once, missing in older saves
  readonly nagOpen?: boolean; // the reminder badge waits for the next claim
}

export type RegionNagStep = 'toast' | 'badge';

export interface RegionNagConfig {
  readonly waiting: string; // {region} filled in
  readonly last: string;
  readonly hold: number; // s
}

export interface RegionUnlockEvents {
  unlock: { readonly region: number; readonly openedPairs: readonly string[] };
  finish: { readonly region: number };
}

export interface RegionsConfig {
  readonly version: number;
  readonly names: readonly string[];
  readonly outerPair: number;
  readonly mixedPair: number;
  readonly unlock: {
    readonly pinned: boolean;
    readonly seed: number;
    readonly startRegion: number;
    readonly order: readonly number[];
    readonly openRegions: readonly number[];
  };
  readonly shrineColors: readonly number[];
  readonly fences: {
    readonly height: number;
    readonly sink: number;
    readonly waterClamp: number;
    readonly minLength: number;
    readonly scatter: ScatterConfig;
  };
  readonly wall: LightWallConfig;
}

export interface LightWallConfig {
  readonly top: number;
  readonly bottom: number;
  readonly color: number;
  readonly colorHot: number;
  readonly fadeNear: number;
  readonly fadeFar: number;
  readonly gridScale: number;
  readonly scrollSpeed: number;
  readonly waterSink: number;
  readonly colliderHalfThickness: number;
  readonly colliderOverlap: number;
  readonly minColliderLength: number;
  readonly hitSlots: number;
  readonly hitLife: number;
  readonly windowMargin: number;
  readonly minMove: number;
  readonly renderOrder: number;
  readonly mirrorStrength: number;
  readonly mirrorHeight: number;
}

export interface LightWallParams {
  fadeNear: number;
  fadeFar: number;
  gridScale: number;
  scrollSpeed: number;
  revealAll: boolean;
}

export interface FencesParams {
  activeRadius: number;
}

export interface RegionBordersSetup {
  readonly scene: THREE.Scene;
  readonly regions: Regions;
  readonly heightField: HeightField;
  readonly physics: Physics;
  readonly fenceModel: GLTF;
  readonly openPairs: ReadonlySet<string>;
}

export interface LightWallUniforms {
  [name: string]: THREE.IUniform;
  readonly uTime: THREE.IUniform<number>;
  readonly uFocus: THREE.IUniform<THREE.Vector3>;
  readonly uColor: THREE.IUniform<THREE.Color>;
  readonly uColorHot: THREE.IUniform<THREE.Color>;
  readonly uFadeNear: THREE.IUniform<number>;
  readonly uFadeFar: THREE.IUniform<number>;
  readonly uGridScale: THREE.IUniform<number>;
  readonly uScrollSpeed: THREE.IUniform<number>;
  readonly uTop: THREE.IUniform<number>;
  readonly uWaterSink: THREE.IUniform<number>;
  readonly uRevealAll: THREE.IUniform<number>;
  readonly uHitLife: THREE.IUniform<number>;
  readonly uHits: THREE.IUniform<THREE.Vector4[]>;
  readonly uStrength: THREE.IUniform<number>;
  readonly uGlowHeight: THREE.IUniform<number>;
}

export interface RegionNagEvents {
  pressed: undefined;
}
