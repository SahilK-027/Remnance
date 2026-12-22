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

export type CritterState = (typeof CRITTER_STATE)[keyof typeof CRITTER_STATE];

export type CritterKindName = 'crab' | 'turtle';

export interface CritterKindConfig {
  readonly size: number; // m along the longest side
  readonly minRoughness: number;
  readonly hitRadius: number; // m around the body centre
  readonly arrowSeatDepth: number; // m past the body centre
  readonly deathRoll: number; // rad it rolls over when killed
  readonly spread: number; // m around home a respawn lands in
  readonly wanderRadius: number; // m around home it picks spots in
  readonly wanderMin: number; // m, nearest wander spot
  readonly arrive: number; // m from a spot that counts as there
  readonly wanderRetry: number; // s before it tries again with no open spot
  readonly minAboveWater: number; // m of sand above the water level
  readonly maxAboveWater: number;
  readonly maxSlope: number; // rise per run
  readonly idleTime: TimeRange;
  readonly wanderSpeed: number; // m/s
  readonly fleeSpeed: number; // m/s
  readonly acceleration: number; // m/s², braking is half as fast again
  readonly turnRate: number; // rad/s
  readonly animationSpeed: number; // m/s at clip speed 1
  readonly maxAnimationRate: number;
  readonly fearRadius: FearRadius;
  readonly headBones: RegExp;
}

export interface CrabConfig extends CritterKindConfig {
  readonly fleeTime: TimeRange; // s of sideways dash before it checks again
  readonly hideTime: number; // s to dig in
  readonly hideDepth: number; // m under the sand
}

export interface TurtleConfig extends CritterKindConfig {
  readonly diveDepth: number; // m under the surface before it counts as gone
}

export interface BeachCrittersConfig {
  readonly streaming: AnimalStreamingConfig;
  readonly respawnTime: number; // s, times 0.7 to 1.3
  readonly respawnMinDistance: number; // m Inyo keeps from home for a respawn
  readonly deathTime: number; // s to roll over
  readonly corpseTime: number; // s the body stays collectable
  readonly collectRadius: number;
  readonly alarmRadius: number; // m in which same-kind neighbours of a kill scatter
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
  sink: number; // m below the ground while digging in or diving
  yaw: number; // rad, 0 faces +Z
  moveYaw: number; // rad of travel, crabs walk sideways to it
  speed: number; // m/s
  roll: number; // rad about the body's length
  timer: number; // s, idle, dash, death or respawn countdown
  targetX: number;
  targetZ: number;
  isActive: boolean;
  animationTime: number; // s of mixer time not yet applied
}

export interface CritterEvents {
  caught: CritterKindName;
  scuttled: SoundPosition; // a crab bolting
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
  readonly snowLift: () => number;
}

export interface BeachCrittersSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly crab: GLTF;
  readonly turtle: GLTF;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
  readonly snowLift: () => number;
}
