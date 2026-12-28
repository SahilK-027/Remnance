import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { KOI_STATE } from '../Config/koi';
import type EventEmitter from '../Game/Core/EventEmitter';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type { TimeRange } from './animals';
import type { SoundPosition } from './audio';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { DropsConfig, SplashSize } from './waterFoam';

export type KoiState = (typeof KOI_STATE)[keyof typeof KOI_STATE];

export interface KoiSwishConfig {
  readonly waves: number;
  readonly sway: number;
  readonly finLift: number;
}

export interface KoiGlideConfig {
  readonly rate: number;
  readonly sway: number;
  readonly speed: number;
  readonly lag: number;
}

export interface KoiBendConfig {
  readonly perTurn: number;
  readonly max: number;
  readonly rate: number;
  readonly bank: number;
}

export interface KoiCoat {
  readonly base: string;
  readonly patch: string;
  readonly weight: number;
}

export interface KoiCoatTexture {
  readonly baseLuma: number;
  readonly patchLuma: number;
  readonly redness: readonly [number, number];
}

export interface KoiBobConfig {
  readonly height: number;
  readonly rate: number;
}

export interface KoiThrashConfig {
  readonly roll: number;
  readonly rate: number;
  readonly swish: number;
  readonly stroke: number;
}

export interface KoiLeapConfig {
  readonly gap: TimeRange;
  readonly nearest: number;
  readonly furthest: number;
  readonly calm: number;
  readonly rise: number;
  readonly air: number;
  readonly dive: number;
  readonly length: number;
  readonly roll: number;
  readonly stroke: number;
  readonly sway: number;
  readonly room: readonly number[];
  readonly minDepth: number;
  readonly lilyGap: number;
  readonly exit: SplashSize & { readonly size: number; readonly carry: number };
  readonly entry: SplashSize & {
    readonly size: number;
    readonly carry: number;
  };
  readonly drips: readonly number[];
  readonly drip: { readonly drops: DropsConfig; readonly carry: number };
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
  readonly size: number;
  readonly bodyLength: number;
  readonly swish: KoiSwishConfig;
  readonly stride: number;
  readonly maxStroke: number;
  readonly glide: KoiGlideConfig;
  readonly meander: { readonly rate: number; readonly turn: number };
  readonly bend: KoiBendConfig;
  readonly leap: KoiLeapConfig;
  readonly finRate: number;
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
  readonly coats: readonly KoiCoat[];
  readonly coatTexture: KoiCoatTexture;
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
  stride: number;
}

export interface Fish {
  readonly index: number;
  readonly school: number;
  readonly homeX: number;
  readonly homeZ: number;
  readonly position: THREE.Vector3;
  readonly clock: StateClock<KoiState>;
  readonly pace: number;
  readonly scale: number;
  readonly phase: number;
  readonly base: THREE.Color;
  readonly patch: THREE.Color;
  yaw: number;
  pitch: number; // nose up is positive
  roll: number; // rad about the body's length, π is belly-up
  fade: number;
  stroke: number; // angle of the tail beat
  sway: number; // size of the tail beat, 1 while cruising
  bend: number; // angle the body curves over its length, positive to its left
  fear: number;
  escapeTime: number;
  thrashTime: number;
  goneTime: number;
  leapTime: number; // since it set off to leap, -1 while it swims
  startY: number; // where a leap or a death began
  startRoll: number; // it lay at when it was shot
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
  caught: undefined;
  leapt: SoundPosition;
  splashed: SoundPosition;
}

export interface KoiLeapsSetup {
  readonly fish: readonly Fish[];
  readonly schools: readonly KoiSchool[];
  readonly heightField: HeightField;
  readonly lilies: PlacementSet;
  readonly foam: WaterFoam | null;
  readonly restY: (fish: Fish, elapsed: number) => number;
  readonly events: EventEmitter<KoiEvents>;
}

export interface KoiSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly lilies: PlacementSet;
  readonly foam: WaterFoam | null;
  readonly model: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
}
