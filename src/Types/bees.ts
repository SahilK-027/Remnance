import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { BEE_STATE, HIVE_MOOD, HIVE_STATE } from '../Config/bees';
import type Player from '../Game/Entities/Player/Player';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

export type BeeState = (typeof BEE_STATE)[keyof typeof BEE_STATE];
export type HiveState = (typeof HIVE_STATE)[keyof typeof HIVE_STATE];
export type HiveMood = (typeof HIVE_MOOD)[keyof typeof HIVE_MOOD];

export interface BeeOrbitConfig {
  readonly radiusMin: number;
  readonly radiusMax: number;
  readonly heightMin: number;
  readonly heightMax: number;
  readonly speedMin: number;
  readonly speedMax: number;
}

export interface HiveConfig {
  readonly scale: number;
  readonly centre: number;
  readonly hitRadius: number;
  readonly bottom: number;
  readonly top: number; // model units above the origin, tip of the twig
  readonly regrowTime: number;
  readonly regrowDistance: number;
}

export interface HoneyConfig {
  readonly bonusChance: number;
  readonly pickupRadius: number;
  readonly pickupHeight: number;
}

export interface BeesConfig {
  readonly perHive: number;
  readonly activeRadius: number;
  readonly alertRadius: number;
  readonly attackRadius: number;
  readonly attackDelay: number;
  readonly chaseSpeed: number;
  readonly homeSpeed: number;
  readonly acceleration: number;
  readonly turnRate: number;
  readonly stingDamage: number;
  readonly stingCooldown: number;
  readonly stingReach: number;
  readonly chestHeight: number;
  readonly retreatTime: number;
  readonly retreatDistance: number;
  readonly giveUpTime: number;
  readonly giveUpDistance: number;
  readonly swimHover: number;
  readonly swimGiveUpRate: number;
  readonly scoutCount: number;
  readonly scoutDistance: number;
  readonly orbit: BeeOrbitConfig;
  readonly chaseSpread: number;
  readonly jitter: number;
  readonly jitterRate: number;
  readonly basicKills: number;
  readonly bodyRadius: number;
  readonly scale: number;
  readonly wingHinge: number;
  readonly flapAngle: number;
  readonly lift: number;
  readonly flapFrequency: number;
  readonly gravity: number;
  readonly deadLinger: number;
  readonly groundClearance: number;
  readonly hive: HiveConfig;
  readonly honey: HoneyConfig;
}

export interface BeesParams {
  alertRadius: number;
  attackRadius: number;
  attackDelay: number;
  chaseSpeed: number;
  stingDamage: number;
  stingCooldown: number;
  giveUpTime: number;
  giveUpDistance: number;
}

export interface Hive {
  readonly index: number;
  readonly anchor: THREE.Vector3; // origin while hanging
  readonly home: THREE.Vector3; // bees orbit here
  readonly centre: THREE.Vector3; // hit sphere centre, follows the fall
  readonly position: THREE.Vector3; // origin now
  readonly quaternion: THREE.Quaternion;
  readonly groundY: number;
  readonly clock: StateClock<HiveState>;
  fallSpeed: number; // m/s
  mood: HiveMood;
  nearTime: number; // s inside the attack radius
  angerTime: number; // s of the current attack, scaled while Inyo swims
  emptyTime: number; // s since it broke or its bees died, -1 while whole
  isActive: boolean; // bees simulated and drawn
}

export interface Bee {
  readonly hive: number;
  readonly slot: number; // order inside the hive, scouts first
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly goal: THREE.Vector3; // retreat point
  readonly clock: StateClock<BeeState>;
  readonly orbitRadius: number; // m
  readonly orbitHeight: number; // m
  readonly orbitSpeed: number; // rad/s
  readonly phase: number; // rad
  yaw: number;
}

export interface BeesEvents {
  sting: number; // hearts
  honeyPicked: number; // honey items
}

export interface BeesSetup {
  readonly scene: THREE.Scene;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly bee: GLTF;
  readonly hive: GLTF;
}
