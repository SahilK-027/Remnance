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
import type { SnowLift } from './trails';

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
  alarm: number;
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
  yaw: number;
  roll: number;
  restY: number;
  restPitch: number;
  speed: number;
  timer: number;
  targetX: number;
  targetZ: number;
  phase: number;
  startle: number;
  fleeTimer: number;
  cornered: number;
  animationTime: number;
  white: boolean;
}

export interface RabbitEvents {
  caught: boolean;
  fled: SoundPosition;
  hit: SoundPosition;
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
  readonly snowLift: SnowLift;
  readonly bloodPools: BloodPoolSpawner;
}
