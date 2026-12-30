import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Bats from '../Game/Entities/Bats/Bats';
import type Forage from '../Game/Entities/Forage/Forage';
import type BirdFlight from '../Game/Entities/Pets/BirdFlight';
import type FlightBounds from '../Game/Entities/Pets/FlightBounds';
import type FightView from '../Game/Systems/FightView/FightView';
import type { TimeRange } from './animals';
import type { HeightSource } from './navigation';
import type { Walker } from './villages';

export type BirdState = 'following' | 'sprinting' | 'exploring' | 'diving';

export interface BirdClip {
  readonly name: string;
  readonly speed: number;
  readonly from?: number; // time into the clip where it starts
}

export interface BirdStrike {
  readonly name: string;
  readonly contact: number; // when in the clip the talons meet the bat
  readonly ease: number;
}

export interface BirdTarget {
  readonly position: THREE.Vector3;
  readonly facing: number;
  readonly isIndoors: boolean; // the camera is in there too
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isAiming: boolean;
  readonly isInBoat: boolean;
  readonly isCarried: boolean;
  readonly isGliding: boolean;
}

/** Inyo as her pets see her, waiting outside a house she is in. */
export interface PetLead extends BirdTarget {
  readonly isSwimming: boolean;
  readonly isBowOut: boolean;
  readonly isGrounded: boolean;
}

export interface PetSurface extends HeightSource {
  isWall(x: number, z: number, walker?: Walker): boolean; // a house or a wall no pet goes into
}

export interface FlightObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly top: number;
}

export interface BirdDive {
  readonly target: THREE.Vector3;
  speed: number;
  acceleration: number;
  response: number;
}

export interface WaypointRoamConfig {
  readonly kind: 'waypoint';
  readonly speed: number;
  readonly distance: TimeRange;
  readonly height: TimeRange;
  readonly turnSpread: number;
  readonly veerChance: number; // odds a leg veers instead of a fresh bearing
  readonly arrive: number;
  readonly slowFrom: number;
  readonly dwellSpeed: number;
  readonly legTimeout: number;
  readonly dwell: TimeRange; // time looking round at a waypoint
}

export interface HopRoamConfig {
  readonly kind: 'hop';
  readonly speed: number;
  readonly far: { readonly distance: TimeRange; readonly height: TimeRange };
  readonly near: { readonly distance: TimeRange; readonly height: TimeRange };
  readonly arrive: number;
  readonly farTime: number;
  readonly nearTime: number;
  readonly again: number; // odds another far hop follows instead of following
}

export type BirdRoamConfig = WaypointRoamConfig | HopRoamConfig;

export interface BirdTurnConfig {
  readonly headingAbove: number;
  readonly stiffness: number;
  readonly damping: number; // 1 is critical
  readonly maxRate: number;
  readonly bankPerRate: number; // rad of roll per rad/s of turn
  readonly bankPerSpeed: number; // added to bankPerRate per unit of speed
  readonly bankEase: number;
  readonly maxBank: number;
  readonly pitchShare: number;
  readonly pitchEase: number;
  readonly maxPitch: number;
}

export interface BirdFlightConfig {
  readonly followSpeed: number;
  readonly sprintSpeed: number;
  readonly catchUpSpeed: number;
  readonly maxAcceleration: number;
  readonly glideDecay: number;
  readonly followDistance: number;
  readonly followHeight: number;
  readonly side: number; // to Inyo's left at first, then the bird slowly crosses from side to side
  readonly sway: {
    readonly sway: number;
    readonly weave: number;
    readonly swoop: number;
  };
  readonly catchUpDistance: number;
  readonly leash: number;
  readonly glideBehind: { readonly from: number; readonly until: number }; // from Inyo where a glide starts and ends
  readonly sink: {
    readonly speed: number; // the fastest it comes down after Inyo
    readonly from: number; // above its place where the glide down starts and ends
    readonly until: number;
    readonly circleSpeed: number;
    readonly circleRadius: number;
  };
  readonly movingAbove: number;
  readonly sprintAbove: number;
  readonly chaseMargin: number;
  readonly aimPark: {
    readonly distance: number;
    readonly height: number;
    readonly side: number;
  }; // behind the aim camera
  readonly bob: { readonly amplitude: number; readonly frequency: number };
  readonly clearance: number;
  readonly cameraClearance: number; // distance the bird keeps from the camera, so it never fills the view
  readonly roam: BirdRoamConfig;
  readonly turn: BirdTurnConfig;
}

export interface BirdPose {
  readonly position: THREE.Vector3;
  yaw: number;
  roll: number;
  pitch: number;
  turnRate: number;
}

export interface BirdRoam {
  readonly target: THREE.Vector3;
  begin(player: THREE.Vector3, velocity: THREE.Vector3): void;
  update(
    delta: number,
    bird: THREE.Vector3,
    player: THREE.Vector3,
    heading: number,
  ): number | null; // null once the roam hands back to following
}

export interface BoneSteeringConfig {
  readonly spine: readonly string[];
  readonly head: readonly string[];
  readonly tail: readonly string[];
  readonly ease: number;
  readonly spineYawPerRate: number; // rad of spine lead per rad/s of turn
  readonly maxSpineYaw: number;
  readonly spineRollShare: number;
  readonly maxSpineRoll: number;
  readonly headYawPerRate: number; // rad of head lead per rad/s of turn
  readonly maxHeadYaw: number;
  readonly headLevel: number; // share of the lean the head undoes, 1 keeps it upright
  readonly tailYawPerRate: number; // rad of tail sweep per rad/s of turn
  readonly maxTailYaw: number;
}

export interface ForagerConfig {
  readonly toast: string;
  readonly every: number;
  readonly retry: number;
  readonly radius: number;
  readonly minDistance: number;
  readonly handedOver: number;
  readonly leash: number;
  readonly perCarried: number; // distance taken off per item of that food she carries
  readonly lowHearts: number;
  readonly mushroomBonus: number;
}

export interface FoodFind {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly food: string;
}

export interface WingBeatConfig {
  readonly tip: string; // bone at the end of one wing
  readonly swing: number; // model units the tip must travel to count as a beat
}

export interface MaviEvents {
  flapped: THREE.Vector3;
  foodSpotted: FoodFind;
  foodGone: undefined;
}

export interface MaviSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly fightView: FightView;
  readonly forage: Forage;
  readonly healthShare: () => number;
  readonly carried: (food: string) => number;
  readonly isOpen: (x: number, z: number) => boolean;
  readonly isIndoors: () => boolean;
}

export interface ForagerSetup {
  readonly config: ForagerConfig;
  readonly forage: Forage;
  readonly events: EventEmitter<MaviEvents>;
  readonly healthShare: () => number;
  readonly carried: (food: string) => number;
  readonly isOpen: (x: number, z: number) => boolean;
  readonly isIndoors: () => boolean;
}

export interface BatGuardConfig {
  readonly radius: number;
  readonly calm: number; // time without an attacking swarm before the next is a new encounter
  readonly retryAfter: number;
  readonly diveSpeed: number;
  readonly diveAcceleration: number;
  readonly diveResponse: number;
  readonly diveCeiling: number;
  readonly leadMax: number;
  readonly talonDrop: number; // from her middle down to her talons
  readonly strikeAt: number;
  readonly strikePass: number;
  readonly passMargin: number;
  readonly maxDive: number;
  readonly diveSlack: number;
  readonly recoverTime: number;
  readonly recoverSide: number;
  readonly recoverHeight: number;
  readonly recoverReach: number;
  readonly recoverSlowFrom: number;
  readonly fightLeash: number;
  readonly fightMemory: number;
  readonly lure: {
    readonly near: number;
    readonly time: number;
    readonly radius: number;
    readonly height: number;
    readonly speed: number;
    readonly ahead: number;
    readonly acceleration: number;
    readonly response: number;
    readonly body: number;
  };
}

export interface RevaEvents {
  flapped: THREE.Vector3;
  dove: undefined;
  struck: boolean; // the whole group now hunts her
}

export interface RevaSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly fightView: FightView;
  readonly bats: Bats;
}

export interface RevaGuardSetup {
  readonly config: BatGuardConfig;
  readonly flight: BirdFlight;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly bats: Bats;
  readonly events: EventEmitter<RevaEvents>;
  readonly recoverSpeed: number;
}
