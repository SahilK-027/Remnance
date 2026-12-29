import type * as THREE from 'three';
import type { DUCK_STATE } from '../Config/ducks';
import type EventEmitter from '../Game/Core/EventEmitter';
import type ClipBeats from '../Game/Entities/Animals/ClipBeats';
import type DuckWaters from '../Game/Entities/Ducks/DuckWaters';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type { AnimalStreamingConfig, FearRadius, TimeRange } from './animals';
import type { SoundPosition } from './audio';
import type { BloodPoolSpawner } from './blood';
import type { StateClock } from './stateMachine';
import type {
  ChurnConfig,
  DropsConfig,
  RingConfig,
  SplashSize,
} from './waterFoam';

export type DuckState = (typeof DUCK_STATE)[keyof typeof DUCK_STATE];

export type DuckClipName =
  | 'float'
  | 'swim'
  | 'flee'
  | 'eat'
  | 'preen'
  | 'flap'
  | 'alert'
  | 'takeoff'
  | 'fly'
  | 'land'
  | 'death';

export type DuckClips = Record<DuckClipName, THREE.AnimationClip>;

export type DuckActivity = 'float' | 'swim' | 'eat' | 'preen' | 'flap';

export interface DuckPlace {
  readonly x: number;
  readonly z: number;
}

export interface DuckHome extends DuckPlace {
  readonly size: number; // ducks in the group
}

export interface Duck {
  readonly index: number;
  readonly flock: DuckFlock;
  readonly holder: THREE.Group;
  readonly model: THREE.Object3D;
  readonly meshes: readonly THREE.Mesh[];
  readonly mixer: THREE.AnimationMixer;
  readonly actions: Record<DuckClipName, THREE.AnimationAction>;
  readonly bodyBone: THREE.Object3D | null;
  readonly clock: StateClock<DuckState>;
  readonly beats: ClipBeats;
  readonly wariness: number;
  readonly phase: number; // sets its sway apart from the others
  current: DuckClipName;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  bank: number;
  speed: number;
  climb: number;
  targetX: number;
  targetZ: number;
  timer: number;
  delay: number; // it waits before it takes off
  runYaw: number; // the way it runs up the water
  haste: number;
  cruiseSpeed: number;
  cruiseHeight: number;
  startHeight: number; // over the water when it begins to land
  startSpeed: number;
  ignore: number; // it leaves Inyo out of mind unless she comes close
  react: number; // before it notices Inyo, below 0 when not counting
  next: DuckActivity | null; // what it does after floating, null for anything
  impact: number; // share of a full plunge, 0 for a duck shot on the water
  restTime: number; // since a dead body came to rest, below 0 while it falls
  animationTime: number;
}

export interface DuckFlock {
  readonly index: number;
  readonly home: DuckHome;
  readonly members: Duck[];
  baseX: number; // where it last settled
  baseZ: number;
  x: number; // middle the ducks keep to
  z: number;
  isActive: boolean;
  alert: number;
  quiet: number; // until a calm duck may call
  alarm: number; // they go on crying out for this long
  cry: number; // until the next of them cries out
  stay: number;
  drift: number;
  retry: number; // until it may look for another place to fly to
  chase: number; // they have been swimming away from Inyo
}

export interface SplashMark extends SplashSize {
  readonly at: number;
  readonly size: number;
}

export interface DuckFoamConfig {
  readonly range: number;
  readonly tail: RingConfig & {
    readonly every: number;
    readonly back: number;
    readonly arc: number;
  };
  readonly kick: {
    readonly every: number;
    readonly back: number;
    readonly churn: ChurnConfig;
    readonly drops: DropsConfig;
    readonly carry: number;
  };
  readonly flap: {
    readonly beats: readonly number[];
    readonly side: number;
    readonly drops: DropsConfig;
    readonly ring: RingConfig;
    readonly churn: ChurnConfig;
    readonly sit: SplashMark;
  };
  readonly takeoff: {
    readonly push: SplashMark;
    readonly steps: readonly number[];
    readonly step: SplashSize & {
      readonly size: number;
      readonly shrink: number;
      readonly side: number;
      readonly back: number;
    };
    readonly carry: number;
  };
  readonly land: {
    readonly skis: readonly number[];
    readonly side: number;
    readonly ahead: number;
    readonly churn: ChurnConfig;
    readonly drops: DropsConfig;
    readonly sit: SplashMark;
    readonly bows: readonly number[];
    readonly bow: RingConfig & { readonly arc: number };
    readonly carry: number;
  };
  readonly eat: {
    readonly ahead: number;
    readonly dip: SplashMark;
    readonly nibbles: readonly number[];
    readonly nibble: RingConfig;
    readonly drips: readonly number[];
    readonly drops: DropsConfig;
    readonly dropHeight: number;
    readonly drip: RingConfig;
  };
  readonly fall: {
    readonly wet: SplashSize & { readonly size: number };
    readonly calm: SplashSize & { readonly size: number };
    readonly rings: readonly number[];
    readonly ring: RingConfig;
  };
}

export interface DucksConfig {
  readonly seed: number;
  readonly homes: readonly DuckHome[];
  readonly size: TimeRange;
  readonly rateSpread: number;
  readonly streaming: AnimalStreamingConfig;
  readonly water: {
    readonly minDepth: number;
    readonly lookAhead: number;
    readonly borderMargin: number;
    readonly push: number;
    readonly shove: { readonly within: number; readonly speed: number };
  };
  readonly raft: {
    readonly spread: number;
    readonly roam: number;
    readonly stride: number;
    readonly space: number;
  };
  readonly drift: TimeRange;
  readonly floatTime: TimeRange;
  readonly activities: readonly {
    readonly state: DuckActivity;
    readonly weight: number;
  }[];
  readonly flapAfter: {
    readonly preen: number;
    readonly land: number;
    readonly flee: number;
  };
  readonly copyChance: number;
  readonly copyRadius: number;
  readonly swim: {
    readonly speed: number;
    readonly turn: number;
    readonly ease: number;
    readonly sway: number;
  };
  readonly flee: {
    readonly speed: number;
    readonly turn: number;
    readonly ease: number;
    readonly rethink: number;
    readonly reach: readonly number[];
    readonly patience: number;
  };
  readonly callChance: number;
  readonly callGap: TimeRange;
  readonly alarm: {
    readonly gap: TimeRange;
    readonly notice: number;
    readonly scatter: number;
  };
  readonly wingBeats: Readonly<
    Partial<Record<DuckClipName, readonly number[]>>
  >;
  readonly alertRadius: FearRadius;
  readonly fleeRadius: FearRadius;
  readonly flyRadius: FearRadius;
  readonly reaction: TimeRange;
  readonly wariness: TimeRange;
  readonly watchTime: TimeRange;
  readonly ignoreTime: TimeRange;
  readonly retreat: number;
  readonly farShare: number;
  readonly rejoin: number;
  readonly retry: number;
  readonly calmTime: number;
  readonly calmRate: number;
  readonly stay: TimeRange;
  readonly landing: {
    readonly reach: number;
    readonly nearest: number;
    readonly step: number;
    readonly maxDepth: number;
    readonly room: number;
    readonly borderMargin: number;
    readonly crossMargin: number;
    readonly clearance: number;
    readonly finalWay: number;
    readonly maxClimb: number;
  };
  readonly takeoffDelay: TimeRange;
  readonly haste: { readonly calm: number; readonly scared: number };
  readonly takeoff: {
    readonly speed: number;
    readonly runFrom: number;
    readonly runUntil: number;
    readonly liftAt: number;
    readonly lift: number;
  };
  readonly flight: {
    readonly speed: number;
    readonly speedSpread: number;
    readonly height: number;
    readonly heightSpread: number;
    readonly turnRate: number;
    readonly bank: number;
    readonly acceleration: number;
    readonly climb: {
      readonly up: number;
      readonly down: number;
      readonly ease: number;
      readonly gain: number;
    };
    readonly slope: number;
    readonly lookAhead: number;
    readonly clearance: number;
    readonly floor: number;
    readonly maxRise: number;
    readonly glide: number;
  };
  readonly touchdown: {
    readonly speed: number;
    readonly height: number;
    readonly brakeFrom: number;
    readonly brakeUntil: number;
  };
  readonly fade: number;
  readonly joinFade: number;
  readonly hitRadius: number;
  readonly bladeRadius: number;
  readonly centreLift: number;
  readonly arrowSeatDepth: number;
  readonly gravity: number;
  readonly plunge: {
    readonly depth: number;
    readonly sink: number;
    readonly rate: number;
    readonly speed: number;
  };
  readonly bob: {
    readonly height: number;
    readonly rate: number;
    readonly roll: number;
    readonly pitch: number;
  };
  readonly landLift: number;
  readonly corpseTime: number;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly collectRadius: number;
  readonly foam: DuckFoamConfig;
}

export interface DuckEvents {
  caught: number;
  called: SoundPosition;
  alarmed: SoundPosition;
  beat: SoundPosition;
  shot: SoundPosition;
  tookOff: SoundPosition;
  landed: SoundPosition;
  flapped: SoundPosition;
  fellIn: SoundPosition;
}

export interface DuckMotionSetup {
  readonly waters: DuckWaters;
  readonly clips: DuckClips;
  readonly random: () => number;
  readonly events: EventEmitter<DuckEvents>;
}

export interface DucksSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly regions: Regions;
  readonly model: {
    readonly scene: THREE.Object3D;
    readonly animations: readonly THREE.AnimationClip[];
  };
  readonly foam: WaterFoam | null;
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly bloodPools: BloodPoolSpawner;
}
