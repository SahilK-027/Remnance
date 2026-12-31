import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { DEER_ROLE, DEER_STATE, REST_PHASE } from '../Config/deer';
import type ClipBeats from '../Game/Entities/Animals/ClipBeats';
import type TurnBend from '../Game/Entities/Animals/TurnBend';
import type DeerBreed from '../Game/Entities/Deer/DeerBreed';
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
import type { SoundPosition } from './audio';
import type { BloodPoolSpawner } from './blood';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { SnowLift } from './trails';
import type { TurnConfig, TurnState } from './turning';

export type DeerState = (typeof DEER_STATE)[keyof typeof DEER_STATE];
export type DeerRole = (typeof DEER_ROLE)[keyof typeof DEER_ROLE];
export type RestPhase = (typeof REST_PHASE)[keyof typeof REST_PHASE];

export type DeerClipName =
  | 'idle'
  | 'look'
  | 'alert'
  | 'graze'
  | 'walk'
  | 'trot'
  | 'sprint'
  | 'leap'
  | 'death'
  | 'deathMirrored'
  | 'lieDown'
  | 'lie'
  | 'standUp'
  | 'turnLeft'
  | 'turnRight';

export type DeerClips = Readonly<Record<DeerClipName, THREE.AnimationClip>>;

export type DeerGait = 'walk' | 'trot' | 'sprint';

export interface DeerPlay {
  readonly rate?: number;
  readonly isOnce?: boolean;
  readonly from?: number;
  readonly fade?: number;
}

export interface DeerBreedConfig {
  readonly length: number;
  readonly scale: number;
  readonly hitRadius: number;
  readonly speeds: Readonly<Record<DeerGait, number>>;
}

export interface DeerPoint {
  readonly x: number;
  readonly z: number;
}

export type DeerGround = (x: number, z: number, region: number) => boolean;

export interface DeerReach {
  readonly radius: number;
  readonly canPass: (x: number, z: number, travelled: number) => boolean;
  readonly canEnd: (x: number, z: number) => boolean;
  readonly score: (x: number, z: number, travelled: number) => number; // the reachable spot with the most wins
}

export interface DeerDrink extends DeerPoint {
  readonly fromX: number; // where it lines up with the water first
  readonly fromZ: number;
  isLinedUp: boolean;
}

export interface FleeScale {
  readonly calm: number;
  readonly panic: number;
}

export interface WalkAndRun {
  readonly walk: number;
  readonly run: number;
}

export interface DeerGaitConfig {
  readonly standing: number;
  readonly runFrom: number;
  readonly speedUp: WalkAndRun;
  readonly slowDown: WalkAndRun;
  readonly turnFirst: number;
  readonly whirl: number;
  readonly turnBrake: number;
  readonly turnScale: WalkAndRun;
  readonly minRate: number;
  readonly fade: number;
  readonly beats: Readonly<
    Record<'trot' | 'sprint' | 'leap', readonly number[]>
  >;
}

export interface DeerConfig {
  readonly breeds: Readonly<Record<'stag' | 'doe', DeerBreedConfig>>;
  readonly fawnScale: number;
  readonly bones: Readonly<
    Record<'pelvis' | 'chest' | 'head' | 'leftSide' | 'rightSide', RegExp>
  >;
  readonly minAboveWater: number;
  readonly stepAboveWater: number;
  readonly maxSlope: number;
  readonly cliffSlope: number;
  readonly coastMargin: number;
  readonly borderMargin: number;
  readonly stepBorderMargin: number;
  readonly roamRadius: number;
  readonly leashRadius: number;
  readonly streaming: AnimalStreamingConfig;
  readonly drift: { readonly speed: number; readonly time: TimeRange };
  readonly spacing: Readonly<Record<'stag' | 'doe' | 'fawn', TimeRange>>;
  readonly slotTime: TimeRange;
  readonly grazeStep: {
    readonly chance: number;
    readonly fan: number;
    readonly length: TimeRange;
  };
  readonly pace: TimeRange;
  readonly trotGap: { readonly adult: number; readonly fawn: number };
  readonly pause: TimeRange;
  readonly gait: DeerGaitConfig;
  readonly clear: {
    readonly reach: number;
    readonly time: number;
    readonly most: number;
  };
  readonly arrive: number;
  readonly grazeTime: TimeRange;
  readonly callGap: TimeRange;
  readonly lookChance: number;
  readonly headDown: {
    readonly graze: TimeSpan;
    readonly alert: Pick<TimeSpan, 'to'>;
  };
  readonly sense: {
    readonly startle: TimeSpan;
    readonly headUp: number;
    readonly every: TimeRange;
  };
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
    readonly startle: TimeRange;
    readonly rest: TimeRange;
  };
  readonly fearRadius: FearRadius;
  readonly alertTime: TimeRange;
  readonly fleeSpeed: number;
  readonly trotAwaySpeed: number;
  readonly woundedShare: number;
  readonly fleeDistance: FleeScale;
  readonly fleeReach: number;
  readonly fleeLead: number;
  readonly fleePass: number;
  readonly drink: {
    readonly every: TimeRange;
    readonly retry: number;
    readonly stay: number;
    readonly share: number;
    readonly reach: number;
    readonly bankHeight: number;
    readonly bankReach: number;
    readonly edge: number;
    readonly dip: number;
    readonly muzzle: number;
    readonly runUp: number;
    readonly gap: number;
    readonly arrive: number;
    readonly sips: TimeRange;
  };
  readonly tilt: { readonly most: number; readonly ease: number };
  readonly calmRadius: FleeScale;
  readonly calmDelay: number;
  readonly turn: TurnConfig;
  readonly pivotMin: number;
  readonly separation: number;
  readonly bend: TurnBendConfig;
  readonly bladeRadius: number;
  readonly arrowSeatDepth: number;
  readonly hitsToKill: number;
  readonly heal: { readonly bleed: number; readonly recover: number };
  readonly leap: {
    readonly every: TimeRange;
    readonly height: number;
    readonly fade: number;
    readonly phase: number;
    readonly maxTurn: number;
  };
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
  readonly rouse: TimeSpan & { readonly rate: number };
  readonly waryShare: number;
}

export interface TimeSpan {
  readonly from: number;
  readonly to: number;
}

export interface DeerHerd {
  readonly homeX: number;
  readonly homeZ: number;
  readonly region: number;
  readonly members: Deer[];
  isActive: boolean;
  x: number;
  z: number;
  driftX: number;
  driftZ: number;
  driftTimer: number;
  lookout: Deer | null;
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
  route: readonly DeerPoint[]; // turning points on the way to where it goes, empty when it can go straight
  drinkTimer: number;
  callTimer: number;
}

export interface Deer extends AnimalBody, TurnState {
  readonly index: number;
  readonly herd: DeerHerd;
  readonly role: DeerRole;
  readonly breed: DeerBreed;
  readonly scale: number;
  readonly pace: number;
  readonly actions: Readonly<Record<DeerClipName, THREE.AnimationAction>>;
  readonly clock: StateClock<DeerState>;
  readonly bend: TurnBend;
  readonly beats: ClipBeats;
  mother: Deer | null;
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
  routeStep: number; // the herd's turning point it heads for
  drink: DeerDrink | null; // null unless it is on its way to the water
  sips: number; // drinks left before it grazes again
  lastBlow: number; // id of the last sword cut that hit it
  hits: number;
  react: number;
  wantsRest: boolean;
  animationTime: number;
  woundTime: number;
  weavePhase: number;
  limpPhase: number;
  dripDistance: number;
  glance: number; // time left staring at Inyo while the herd watches, below 0 the time until the next stare
  look: number;
  pivotFrom: number;
  pivotBy: number;
  pivotTime: number;
  pivotDuration: number; // time of the standing turn, 0 when standing still
  pivotState: DeerState;
  hasSensed: boolean; // has raised its head since the herd began watching Inyo
  isWary: boolean; // looks back at the threat before it grazes again
  hasTurned: boolean; // already whirled round once in this flight
  travel: number; // speed it really covered this frame
  senseWait: number; // time before it searches again
  senseTime: number; // time left of the alert clip, 0 when it is not playing
  leapTime: number; // time left of a leap, 0 while running
  leapWait: number;
}

export type DeerMood = 'calm' | 'alarm' | 'hurt';

export interface DeerCall {
  readonly at: SoundPosition;
  readonly role: DeerRole;
  readonly mood: DeerMood;
}

export interface DeerEvents {
  caught: DeerRole;
  called: DeerCall;
  stepped: SoundPosition;
}

export interface DeerSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly regions: Regions;
  readonly placement: PlacementSet;
  readonly stag: GLTF;
  readonly doe: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
  readonly hour: () => number;
  readonly snowLift: SnowLift;
  readonly bloodPools: BloodPoolSpawner;
}
