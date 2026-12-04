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
  readonly speed: number; // m/s the clip's feet travel at the adult scale, 0 when it stands
}

export type PronghornClips = Readonly<Record<PronghornClipName, PronghornClip>>;

export interface FleeScale {
  readonly calm: number; // m when Inyo walks up
  readonly panic: number; // m when she sprints in or shoots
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
  x: number; // m, the herd centre the members keep their places round
  z: number;
  driftX: number; // m, where the centre is drifting to
  driftZ: number;
  driftTimer: number; // s until a new drift target
  lookout: Pronghorn | null;
  lookoutTimer: number; // s until another adult takes the watch
  restTimer: number; // s until the next rest, or left of the current one
  isResting: boolean;
  isFleeing: boolean;
  isPanicked: boolean; // bolting, not trotting off
  isWatching: boolean; // heads up, watching Inyo
  fleeX: number; // m, the point the herd runs to
  fleeZ: number;
  fleeTimer: number; // s until the flee point is picked again
  calmTimer: number; // s the threat has been past the calm radius
}

export interface Pronghorn extends AnimalBody, TurnState {
  readonly index: number;
  readonly herd: PronghornHerd;
  readonly role: PronghornRole;
  readonly scale: number;
  readonly actions: Readonly<Record<PronghornClipName, THREE.AnimationAction>>;
  readonly clock: StateClock<PronghornState>;
  readonly bend: TurnBend;
  mother: Pronghorn | null; // a fawn's doe
  current: THREE.AnimationAction | null;
  x: number;
  y: number;
  z: number;
  pitch: number; // rad along the slope it lies on
  speed: number; // m/s
  timer: number; // s on the current clip, alert, or death and respawn countdown
  restPhase: RestPhase;
  slotAngle: number; // rad round the herd centre
  slotDistance: number; // m from the herd centre
  slotTimer: number; // s until a new place in the herd
  hits: number; // arrows taken
  react: number; // s before it follows the herd into watching, an alarm, lying down or getting up
  wantsRest: boolean; // lies down once its react time runs out
  animationTime: number; // s of mixer time not yet applied
  woundTime: number; // s since the last arrow while wounded
  weavePhase: number; // rad through the side to side swing of a fleeing animal
  limpPhase: number; // rad through a wounded animal's stride
  dripDistance: number; // m run since its last blood drop
  glance: number; // s left staring at Inyo while the herd watches, below 0 the time until the next stare
  look: number; // rad the head turns off the body toward what it watches
  pivotFrom: number; // rad of yaw a standing turn starts at
  pivotBy: number; // rad the standing turn swings
  pivotTime: number; // s into the standing turn
  pivotDuration: number; // s of the standing turn, 0 when standing still
  pivotState: PronghornState; // state the standing turn belongs to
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
  readonly hour: () => number; // time of day, 0 to 24
  readonly snowLift: () => number; // m the ground sits under the snow layer
  readonly bloodPools: BloodPoolSpawner;
}
