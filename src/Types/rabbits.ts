import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { RABBIT_STATE } from '../Config/rabbits';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type {
  AnimalBody,
  AnimalStreamingConfig,
  FearRadius,
  TimeRange,
} from './animals';
import type { SoundPosition } from './audio';
import type { BloodPoolSpawner } from './blood';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

export type RabbitState = (typeof RABBIT_STATE)[keyof typeof RABBIT_STATE];

export interface RabbitsConfig {
  readonly length: number;
  readonly roughness: number;
  readonly minAboveWater: number;
  readonly maxSlope: number;
  readonly cliffSlope: number;
  readonly coastMargin: number;
  readonly borderMargin: number;
  readonly homeRadius: number;
  readonly leashRadius: number;
  readonly streaming: AnimalStreamingConfig;
  readonly grazeTime: TimeRange;
  readonly wanderSpeed: number;
  readonly fleeSpeed: number;
  readonly hopRate: { readonly wander: number; readonly flee: number };
  readonly turnRate: number;
  readonly fearRadius: FearRadius;
  readonly startle: TimeRange;
  readonly calmRadius: number;
  readonly calmDelay: number;
  readonly alarmTime: number;
  readonly zigzagRate: number;
  readonly zigzagAngle: number;
  readonly hitRadius: number;
  readonly arrowSeatDepth: number;
  readonly deathTime: number;
  readonly corpseTime: number;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly collectRadius: number;
  readonly whiteShare: number;
  readonly winterWhiteShare: number;
}

export interface RabbitGroup {
  readonly x: number;
  readonly z: number;
  readonly region: number;
  readonly members: Rabbit[];
  isActive: boolean;
  alarm: number; // s the group keeps fleeing
}

export interface Rabbit extends AnimalBody {
  readonly index: number;
  readonly group: RabbitGroup;
  readonly idle: THREE.AnimationAction;
  readonly hop: THREE.AnimationAction;
  readonly clock: StateClock<RabbitState>;
  current: THREE.AnimationAction | null;
  x: number;
  y: number;
  z: number;
  yaw: number; // rad, 0 faces +Z
  roll: number; // rad onto its side
  restY: number; // m, ground under the lying body
  restPitch: number; // rad along the slope it lies on
  speed: number; // m/s
  timer: number; // s, graze length or death and respawn countdown
  targetX: number;
  targetZ: number;
  phase: number; // rad of the flee weave
  startle: number; // s left frozen before bolting
  fleeTimer: number; // s until the flee target is picked again
  cornered: number; // s frozen before trying again when boxed in
  animationTime: number; // s of mixer time not yet applied
  white: boolean;
}

export interface RabbitEvents {
  caught: boolean; // white coat
  fled: SoundPosition; // the first of a group to bolt
  hit: SoundPosition; // struck down by an arrow
}

export interface RabbitsSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly regions: Regions;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly brown: THREE.Texture;
  readonly white: THREE.Texture;
  readonly cooldowns: Readonly<Record<string, number>>; // save key → epoch ms the slot respawns
  readonly isWinter: () => boolean;
  readonly snowLift: () => number; // m the ground sits under the snow layer
  readonly bloodPools: BloodPoolSpawner;
}
