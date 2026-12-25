import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { BEE_STATE, HIVE_MOOD, HIVE_STATE } from '../Config/bees';
import type Player from '../Game/Entities/Player/Player';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { ArrowKind } from './archery';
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
  readonly top: number;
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
  readonly arrowKills: Readonly<Record<ArrowKind, number>>;
  readonly bodyRadius: number;
  readonly hitsToKill: number;
  readonly knock: { readonly speed: number; readonly lift: number };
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
  readonly anchor: THREE.Vector3;
  readonly home: THREE.Vector3;
  readonly centre: THREE.Vector3;
  readonly position: THREE.Vector3;
  readonly quaternion: THREE.Quaternion;
  readonly groundY: number;
  readonly clock: StateClock<HiveState>;
  fallSpeed: number;
  mood: HiveMood;
  nearTime: number;
  angerTime: number;
  emptyTime: number; // s since it broke or its bees died, -1 while whole
  isActive: boolean;
}

export interface Bee {
  readonly hive: number;
  readonly slot: number;
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly goal: THREE.Vector3;
  readonly clock: StateClock<BeeState>;
  readonly orbitRadius: number;
  readonly orbitHeight: number;
  readonly orbitSpeed: number;
  readonly phase: number;
  yaw: number;
  cuts: number; // taken since it came back
  lastBlow: number;
}

export interface BeesEvents {
  sting: number; // hearts
  honeyPicked: number;
  burnt: number;
  hiveLanded: THREE.Vector3;
}

export interface BeesSetup {
  readonly scene: THREE.Scene;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly bee: GLTF;
  readonly hive: GLTF;
}
