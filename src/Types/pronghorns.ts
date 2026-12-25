import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type {
  PRONGHORN_ROLE,
  PRONGHORN_STATE,
  REST_PHASE,
} from '../Config/pronghorns';
import type TurnBend from '../Game/Entities/Animals/TurnBend';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type {
  AnimalBody,
  AnimalStreamingConfig,
  FearRadius,
  TimeRange,
  TurnBendConfig,
} from './animals';
import type { BloodPoolSpawner } from './blood';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { TurnConfig, TurnState } from './turning';

export type PronghornState =
  (typeof PRONGHORN_STATE)[keyof typeof PRONGHORN_STATE];
export type PronghornRole =
  (typeof PRONGHORN_ROLE)[keyof typeof PRONGHORN_ROLE];
export type RestPhase = (typeof REST_PHASE)[keyof typeof REST_PHASE];

export type PronghornClipName =
  | 'idle'
  | 'look'
  | 'graze'
  | 'walk'
  | 'trot'
  | 'sprint'
  | 'death'
  | 'deathMirrored'
  | 'lieDown'
  | 'lie'
  | 'standUp'
  | 'turnLeft'
  | 'turnRight';

export interface PronghornClip {
  readonly clip: THREE.AnimationClip;
  readonly speed: number;
}

export type PronghornClips = Readonly<Record<PronghornClipName, PronghornClip>>;

export interface FleeScale {
  readonly calm: number;
  readonly panic: number;
}

export interface PronghornsConfig {
  readonly length: number;
  readonly fawnScale: number;
  readonly roughness: number;
  readonly minAboveWater: number;
  readonly maxSlope: number;
  readonly cliffSlope: number;
  readonly coastMargin: number;
  readonly borderMargin: number;
  readonly stepBorderMargin: number;
  readonly roamRadius: number;
  readonly leashRadius: number;
  readonly streaming: AnimalStreamingConfig;
  readonly drift: { readonly speed: number; readonly time: TimeRange };
  readonly spacing: Readonly<Record<'buck' | 'doe' | 'fawn', TimeRange>>;
  readonly slotTime: TimeRange;
  readonly walkSpeed: number;
  readonly trotSpeed: number;
  readonly trotGap: number;
  readonly arrive: number;
  readonly grazeTime: TimeRange;
  readonly lookChance: number;
  readonly lookoutTime: TimeRange;
  readonly lookoutReach: number;
  readonly watchShare: number;
  readonly glance: { readonly stare: TimeRange; readonly away: TimeRange };
  readonly panicLevel: number;
  readonly rest: {
    readonly every: TimeRange;
    readonly length: TimeRange;
    readonly share: number;
  };
  readonly night: {
    readonly start: number;
    readonly end: number;
    readonly share: number;
    readonly wake: TimeRange;
  };
  readonly react: {
    readonly watch: TimeRange;
    readonly alarm: TimeRange;
    readonly rest: TimeRange;
  };
  readonly fearRadius: FearRadius;
  readonly alertTime: TimeRange;
  readonly fleeSpeed: number;
  readonly trotAwaySpeed: number;
  readonly woundedShare: number;
  readonly fleeDistance: FleeScale;
  readonly fleeHeadings: number;
  readonly fleeSpread: number;
  readonly calmRadius: FleeScale;
  readonly calmDelay: number;
  readonly turn: TurnConfig;
  readonly fleeTurnScale: number;
  readonly pivotMin: number;
  readonly separation: number;
  readonly bend: TurnBendConfig;
  readonly hitRadius: number;
  readonly bladeRadius: number;
  readonly arrowSeatDepth: number;
  readonly hitsToKill: number;
  readonly heal: { readonly bleed: number; readonly recover: number };
  readonly fleeWeave: {
    readonly angle: number;
    readonly rate: number;
    readonly wounded: number;
  };
  readonly limp: {
    readonly stride: number;
    readonly depth: number;
    readonly roll: number;
  };
  readonly corpseTime: number;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly collectRadius: number;
  readonly crossfade: number;
}

export interface PronghornHerd {
  readonly homeX: number;
  readonly homeZ: number;
  readonly region: number;
  readonly members: Pronghorn[];
  isActive: boolean;
  x: number;
  z: number;
  driftX: number;
  driftZ: number;
  driftTimer: number;
  lookout: Pronghorn | null;
  lookoutTimer: number;
  restTimer: number;
  isResting: boolean;
  isFleeing: boolean;
  isPanicked: boolean;
  isWatching: boolean;
  fleeX: number;
  fleeZ: number;
  fleeTimer: number;
  calmTimer: number;
}

export interface Pronghorn extends AnimalBody, TurnState {
  readonly index: number;
  readonly herd: PronghornHerd;
  readonly role: PronghornRole;
  readonly scale: number;
  readonly actions: Readonly<Record<PronghornClipName, THREE.AnimationAction>>;
  readonly clock: StateClock<PronghornState>;
  readonly bend: TurnBend;
  mother: Pronghorn | null;
  current: THREE.AnimationAction | null;
  x: number;
  y: number;
  z: number;
  pitch: number;
  speed: number;
  timer: number;
  restPhase: RestPhase;
  slotAngle: number;
  slotDistance: number;
  slotTimer: number;
  lastBlow: number; // id of the last sword cut that hit it
  hits: number;
  react: number;
  wantsRest: boolean;
  animationTime: number;
  woundTime: number;
  weavePhase: number;
  limpPhase: number;
  dripDistance: number;
  glance: number; // s left staring at Inyo while the herd watches, below 0 the time until the next stare
  look: number;
  pivotFrom: number;
  pivotBy: number;
  pivotTime: number;
  pivotDuration: number; // s of the standing turn, 0 when standing still
  pivotState: PronghornState;
}

export interface PronghornEvents {
  caught: PronghornRole;
}

export interface PronghornsSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly regions: Regions;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly buck: THREE.Texture;
  readonly doe: THREE.Texture;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
  readonly hour: () => number;
  readonly snowLift: () => number;
  readonly bloodPools: BloodPoolSpawner;
}
