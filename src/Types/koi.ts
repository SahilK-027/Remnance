import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { KOI_STATE } from '../Config/koi';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

export type KoiState = (typeof KOI_STATE)[keyof typeof KOI_STATE];

export interface KoiSwishConfig {
  readonly frequency: number;
  readonly amplitude: number;
  readonly speed: number;
}

export interface KoiBobConfig {
  readonly height: number;
  readonly rate: number;
}

export interface KoiThrashConfig {
  readonly roll: number;
  readonly rate: number;
  readonly swish: number;
}

export interface KoiConfig {
  readonly activeRadius: number;
  readonly swimSpeed: number;
  readonly swimDepth: number;
  readonly bobHeight: number;
  readonly bobRate: number;
  readonly bedClearance: number;
  readonly surfaceClearance: number;
  readonly lookAhead: number;
  readonly probeEvery: number;
  readonly maxSlope: number;
  readonly turnSpeed: number;
  readonly minSwimDepth: number;
  readonly escapeTime: number;
  readonly wanderRadius: number;
  readonly wanderReturnBias: number;
  readonly fleeRadius: number;
  readonly fearSpeed: number;
  readonly fearRate: number;
  readonly predator: { readonly radius: number; readonly fearSpeed: number };
  readonly restLift: number;
  readonly carriedLinger: number;
  readonly swish: KoiSwishConfig;
  readonly hitRadius: number;
  readonly riseTime: number;
  readonly floatTime: number;
  readonly sinkTime: number;
  readonly floatOffset: number;
  readonly floatBob: KoiBobConfig;
  readonly thrashTime: number;
  readonly thrash: KoiThrashConfig;
  readonly collectRadius: number;
  readonly dissolveHeight: number;
  readonly tints: readonly string[];
}

export interface KoiParams {
  activeRadius: number;
  swimSpeed: number;
  swimDepth: number;
  lookAhead: number;
  turnSpeed: number;
  minSwimDepth: number;
  wanderRadius: number;
  wanderReturnBias: number;
  fleeRadius: number;
  fearSpeed: number;
  fearRate: number;
}

export interface Fish {
  readonly index: number;
  readonly school: number;
  readonly homeX: number;
  readonly homeZ: number;
  readonly position: THREE.Vector3;
  readonly clock: StateClock<KoiState>;
  readonly pace: number; // times the swim speed
  readonly scale: number;
  readonly phase: number; // rad, tail wave offset
  readonly variant: number; // index into KOI.tints
  yaw: number; // rad, 0 faces +Z
  roll: number; // rad about the body's length, π is belly-up
  fade: number; // 0..1 render scale while sinking
  fear: number; // 0..1
  escapeTime: number; // s left steering out of the shallows
  thrashTime: number; // s of death flop left
  goneTime: number; // s hidden before the respawn
  restY: number; // m ground height a koi dropped on land lies at, NaN on water
  probeSlope: number;
  probeNormalX: number;
  probeNormalZ: number;
}

export interface KoiSchool {
  readonly centreX: number;
  readonly centreZ: number;
  readonly fish: readonly number[];
  isActive: boolean;
}

export interface KoiEvents {
  caught: number; // variant of the collected koi
}

export interface KoiSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
}
