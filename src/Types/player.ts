import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';

export interface SwimConfig {
  readonly chestOffset: number;
  readonly minDepth: number;
  readonly hysteresis: number;
  readonly leaveDelay: number;
  readonly speedMultiplier: number;
  readonly pitch: number;
  readonly floatDepth: number;
  readonly floatRate: number;
  readonly maxRiseSpeed: number;
  readonly maxSettleSpeed: number;
  readonly plunge: {
    readonly from: number;
    readonly max: number;
    readonly drag: number;
  };
}

export interface UntangleConfig {
  readonly still: number;
  readonly minSpeed: number;
  readonly turn: number;
  readonly slipTime: number;
  readonly slipReach: number;
  readonly holdTime: number;
  readonly gap: number;
  readonly spots: number;
  readonly minBack: number;
  readonly maxBack: number;
}

export interface StairsConfig {
  readonly height: number;
  readonly drop: number;
  readonly minRise: number;
  readonly near: number;
  readonly far: number;
  readonly maxLiftSpeed: number;
  readonly holdWithin: number;
  readonly minFloorNormal: number;
  readonly caughtShare: number;
  readonly caughtWithin: number;
  readonly freeSpeed: number;
  readonly samples: number;
  readonly reach: number;
  readonly blendTime: number;
  readonly followRate: number;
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
  readonly glideDrain: number;
  readonly regenDelay: number;
  readonly regenRate: number;
  readonly exhaustedRegenScale: number;
  readonly bonusRing: number;
  readonly bonusRings: number;
}

export type TiredBend = readonly [x: number, z: number]; // about the bone's own axes, x folds a spine bone forward and drops a shoulder, z swings an arm

export interface TiredConfig {
  readonly shown: number;
  readonly inRate: number;
  readonly outRate: number;
  readonly breath: number;
  readonly inhale: number;
  readonly settle: number;
  readonly bones: readonly {
    readonly name: string;
    readonly stand: TiredBend; // held while she stands
    readonly move: TiredBend; // held while she moves
    readonly heave: TiredBend; // added at the top of each breath
  }[];
}

export interface PlayerGait {
  readonly pace: number; // of her ground speed
  readonly stride: number; // of her leg speed
  readonly canSprint: boolean;
}

export interface PlayerDrive {
  readonly yaw: number;
  readonly speed: number | null; // null leaves the moving to her own steering
}

export interface StaminaUse {
  sprinting: boolean;
  climbing: boolean;
  swimming: boolean;
  swimSprinting: boolean;
  gliding: boolean;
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
  readonly isOpen: (x: number, z: number) => boolean;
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
  readonly stairs: StairsConfig;
  readonly untangle: UntangleConfig;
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
    readonly speed: number;
    readonly time: number;
    readonly up: number;
  };
  readonly health: HealthConfig;
  readonly tired: TiredConfig;
  readonly idleAction: {
    readonly wait: readonly [number, number];
    readonly fadeTime: number;
  };
}

export type FaceName =
  | 'calm'
  | 'halfShut'
  | 'shut'
  | 'attack'
  | 'aim'
  | 'alert'
  | 'surprised'
  | 'hurt'
  | 'tired'
  | 'happy';

export interface FaceTint {
  readonly eyes: readonly [number, number, number];
  readonly glow: readonly [number, number, number] | null;
}

export interface PlayerSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly input: Input;
  readonly model: GLTF;
  readonly faces: THREE.Texture;
  readonly spawn: THREE.Vector3;
  readonly spawnYaw: number; // 0 faces +z
  readonly spawnSwimming: boolean;
  readonly vitals: { readonly hearts: number; readonly gold: number } | null;
}

export interface PlayerAnimationEvents {
  finished: PlayerClip;
}

export interface PlayerEvents {
  jumped: { moving: boolean };
  jumpLanded: { moving: boolean };
  respawned: undefined;
}

export interface PlayerHealthEvents {
  respawn: undefined;
  regen: undefined;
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
  | 'swimSprint'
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
