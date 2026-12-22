import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';

export interface SwimConfig {
  readonly chestOffset: number;
  readonly minDepth: number;
  readonly hysteresis: number;
  readonly switchDelay: number;
  readonly speedMultiplier: number;
  readonly pitch: number;
  readonly buoyancyTargetDepth: number;
  readonly buoyancyStrength: number;
  readonly buoyancyDamping: number;
  readonly buoyancyForceMin: number;
  readonly buoyancyForceMax: number;
  readonly splashEntryDamping: number;
}

export interface HealthConfig {
  readonly max: number;
  readonly goldMax: number;
  readonly fallSafeHeight: number;
  readonly fallMetresPerHeart: number;
  readonly regenDelay: number;
  readonly regenEvery: number;
  readonly hitImmuneTime: number;
  readonly deathWatch: number;
  readonly deathFade: number;
  readonly deathHold: number;
  readonly wakeFade: number;
  readonly flashTime: number;
  readonly flashColor: string;
}

export interface StaminaConfig {
  readonly max: number;
  readonly sprintDrain: number;
  readonly climbDrain: number;
  readonly swimDrain: number;
  readonly swimSprintDrain: number;
  readonly treadRegenScale: number;
  readonly tiredSpeed: number;
  readonly swimTiredSpeed: number;
  readonly paddleDrain: number;
  readonly paddleTiredSpeed: number;
  readonly regenDelay: number;
  readonly regenRate: number;
  readonly exhaustedRegenScale: number;
  readonly bonusRing: number;
  readonly bonusRings: number;
}

export interface StaminaUse {
  sprinting: boolean;
  climbing: boolean;
  swimming: boolean;
  swimSprinting: boolean;
  paddling: boolean;
  treading: boolean;
}

export interface SpawnConfig {
  readonly freshAboveWater: number;
  readonly aboveWater: number;
  readonly lowland: number;
  readonly dryRings: readonly number[];
  readonly ringDirections: number;
  readonly ringAboveWater: number;
  readonly neighbourStep: number;
  readonly neighbourAboveWater: number;
  readonly maxRise: number;
  readonly nearTree: number;
  readonly deepForest: number;
  readonly searchStep: number;
  readonly searchRings: number;
  readonly edgeMargin: number;
  readonly safeMaxY: number;
  readonly safeMinY: number;
  readonly snapBelow: number;
  readonly snapAbove: number;
  readonly perchReach: number;
  readonly perchLift: number;
}

export interface SpawnGround {
  readonly height: (x: number, z: number) => number;
  readonly isOpen: (x: number, z: number) => boolean; // clear of trunks and deep forest
  readonly isUnlocked: (x: number, z: number) => boolean;
}

export interface PlayerConfig {
  readonly spawn: SpawnConfig;
  readonly radius: number;
  readonly height: number;
  readonly walkSpeed: number;
  readonly sprintMultiplier: number;
  readonly turnSpeed: number;
  readonly stopRate: number;
  readonly maxWalkableSlope: number;
  readonly climbMinSlope: number;
  readonly slideFriction: number;
  readonly slideMaxSpeed: number;
  readonly idleDriftSlipSpeed: number;
  readonly linearDamping: number;
  readonly friction: number;
  readonly density: number;
  readonly maxStepHeight: number;
  readonly crossfadeTime: number;
  readonly jumpFadeTime: number;
  readonly jumpHeight: number;
  readonly jumpHeightMoving: number;
  readonly jumpCoyoteTime: number;
  readonly jumpBufferTime: number;
  readonly jumpAirControl: number;
  readonly airborneClearance: number;
  readonly terrainBand: number;
  readonly jumpLandingFadeTime: number;
  readonly groundDistance: number;
  readonly maxGroundingSpeed: number;
  readonly fallMinClearance: number;
  readonly fallMinDownSpeed: number;
  readonly fallEnterSteps: number;
  readonly swim: SwimConfig;
  readonly stamina: StaminaConfig;
  readonly hitKnockback: {
    readonly speed: number; // m/s
    readonly time: number; // s
    readonly up: number; // m/s
  };
  readonly health: HealthConfig;
}

export interface PlayerSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly input: Input;
  readonly model: GLTF;
  readonly rideClips: readonly THREE.AnimationClip[]; // seated on the horse, kept in their own file
  readonly spawn: THREE.Vector3;
  readonly spawnYaw: number; // rad, 0 faces +z
  readonly spawnSwimming: boolean; // saved mid-swim, floats from the first step
  readonly vitals: { readonly hearts: number; readonly gold: number } | null;
}

export interface PlayerAnimationEvents {
  finished: PlayerClip;
}

export interface PlayerEvents {
  jumped: { moving: boolean };
  jumpLanded: { moving: boolean }; // the feet touch down after a jump
  respawned: undefined;
}

export interface PlayerHealthEvents {
  respawn: undefined;
  regen: undefined; // a heart grew back
}

export type PlayerClip =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'jumpInPlace'
  | 'jumpMoving'
  | 'falling'
  | 'slipping'
  | 'swim'
  | 'paddle'
  | 'sittingIdle'
  | 'hanging'
  | 'rideIdle'
  | 'rideWalk'
  | 'rideTrot'
  | 'rideGallop'
  | 'rideSwim'
  | 'rideRear'
  | 'rideJump'
  | 'arrowIdle'
  | 'arrowWalk'
  | 'arrowRun'
  | 'arrowDraw'
  | 'arrowRecoil'
  | 'arrowAimIdle'
  | 'arrowAimForward'
  | 'arrowAimBackward'
  | 'arrowAimLeft'
  | 'arrowAimRight'
  | 'death'
  | 'arrowDeath';
