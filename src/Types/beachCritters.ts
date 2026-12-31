import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { CRITTER_STATE } from '../Config/beachCritters';
import type EventEmitter from '../Game/Core/EventEmitter';
import type HeightField from '../Game/World/Terrain/HeightField';
import type {
  AnimalBody,
  AnimalStreamingConfig,
  FearRadius,
  TimeRange,
} from './animals';
import type { SoundPosition } from './audio';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { SnowLift } from './trails';

export type CritterState = (typeof CRITTER_STATE)[keyof typeof CRITTER_STATE];

export type CritterKindName = 'crab' | 'turtle';

export interface CritterKindConfig {
  readonly size: number;
  readonly minRoughness: number;
  readonly hitRadius: number;
  readonly arrowSeatDepth: number;
  readonly deathRoll: number;
  readonly spread: number;
  readonly wanderRadius: number;
  readonly wanderMin: number;
  readonly arrive: number;
  readonly wanderRetry: number;
  readonly minAboveWater: number;
  readonly maxAboveWater: number;
  readonly maxSlope: number;
  readonly idleTime: TimeRange;
  readonly wanderSpeed: number;
  readonly fleeSpeed: number;
  readonly acceleration: number;
  readonly turnRate: number;
  readonly animationSpeed: number;
  readonly maxAnimationRate: number;
  readonly fearRadius: FearRadius;
  readonly headBones: RegExp;
}

export interface CrabConfig extends CritterKindConfig {
  readonly fleeTime: TimeRange;
  readonly hideTime: number;
  readonly hideDepth: number;
}

export interface TurtleConfig extends CritterKindConfig {
  readonly diveDepth: number;
}

export interface BeachCrittersConfig {
  readonly streaming: AnimalStreamingConfig;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly deathTime: number;
  readonly corpseTime: number;
  readonly collectRadius: number;
  readonly alarmRadius: number;
  readonly crab: CrabConfig;
  readonly turtle: TurtleConfig;
}

export interface Critter extends AnimalBody {
  readonly index: number;
  readonly homeX: number;
  readonly homeZ: number;
  readonly action: THREE.AnimationAction;
  readonly clock: StateClock<CritterState>;
  x: number;
  y: number;
  z: number;
  sink: number;
  yaw: number;
  moveYaw: number; // direction of travel, crabs walk sideways to it
  speed: number;
  roll: number;
  timer: number;
  targetX: number;
  targetZ: number;
  isActive: boolean;
  animationTime: number;
}

export interface CritterEvents {
  caught: CritterKindName;
  scuttled: SoundPosition;
}

export interface CritterKindSetup {
  readonly name: CritterKindName;
  readonly root: THREE.Object3D;
  readonly heightField: HeightField;
  readonly rows: Float32Array;
  readonly fieldCount: number;
  readonly model: GLTF;
  readonly config: CrabConfig | TurtleConfig;
  readonly events: EventEmitter<CritterEvents>;
  readonly snowLift: SnowLift;
}

export interface BeachCrittersSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly crab: GLTF;
  readonly turtle: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
  readonly snowLift: SnowLift;
}
