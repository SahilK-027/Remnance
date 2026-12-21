import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Bats from '../Game/Entities/Bats/Bats';
import type Forage from '../Game/Entities/Forage/Forage';
import type BirdFlight from '../Game/Entities/Pets/BirdFlight';
import type FlightBounds from '../Game/Entities/Pets/FlightBounds';
import type { TimeRange } from './animals';

export type BirdState = 'following' | 'sprinting' | 'exploring' | 'diving';

export interface BirdTarget {
  readonly position: THREE.Vector3;
  readonly facing: number; // rad
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isAiming: boolean;
  readonly isInBoat: boolean;
  readonly isCarried: boolean; // in the boat or on the horse
  readonly isGliding: boolean;
}

export interface FlightObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number; // m, pushed round, never lifted over
  readonly top: number; // m world height of the roof
}

export interface BirdDive {
  readonly target: THREE.Vector3;
  speed: number; // m/s
  acceleration: number; // m/s², most
  response: number; // 1/s, share of the speed gap closed per second
}

export interface WaypointRoamConfig {
  readonly kind: 'waypoint';
  readonly speed: number; // m/s
  readonly distance: TimeRange; // m from Inyo
  readonly height: TimeRange; // m over Inyo
  readonly turnSpread: number; // rad, most a leg veers off the last bearing
  readonly veerChance: number; // odds a leg veers instead of a fresh bearing
  readonly arrive: number; // m from the waypoint that counts as reached
  readonly slowFrom: number; // m from the waypoint speed starts easing down
  readonly dwellSpeed: number; // m/s gliding on while looking round
  readonly legTimeout: number; // s before an unreached waypoint is given up
  readonly dwell: TimeRange; // s looking round at a waypoint
}

export interface HopRoamConfig {
  readonly kind: 'hop';
  readonly speed: number; // m/s
  readonly far: { readonly distance: TimeRange; readonly height: TimeRange }; // m
  readonly near: { readonly distance: TimeRange; readonly height: TimeRange }; // m, the first hop after Inyo stops
  readonly arrive: number; // m
  readonly farTime: number; // s a far hop may take
  readonly nearTime: number; // s a near hop may take
  readonly again: number; // odds another far hop follows instead of following
}

export type BirdRoamConfig = WaypointRoamConfig | HopRoamConfig;

export interface SpringTurnConfig {
  readonly kind: 'spring';
  readonly headingAbove: number; // m/s level speed before the heading follows the flight line
  readonly stiffness: number; // rad/s natural frequency
  readonly damping: number; // 1 is critical
  readonly maxRate: number; // rad/s
  readonly bankPerRate: number; // rad of roll per rad/s of turn
  readonly bankEase: number; // 1/s
  readonly maxBank: number; // rad
  readonly pitchShare: number; // share of the true climb angle shown
  readonly pitchEase: number; // 1/s
  readonly maxPitch: number; // rad
}

export interface EaseTurnConfig {
  readonly kind: 'ease';
  readonly headingAbove: number; // m/s
  readonly rate: number; // 1/s yaw ease
  readonly bankPerSideways: number; // rad of roll per m/s² sideways
  readonly bankEase: number; // 1/s
  readonly maxBank: number; // rad
}

export type BirdTurnConfig = SpringTurnConfig | EaseTurnConfig;

export interface BirdFlightConfig {
  readonly followSpeed: number; // m/s
  readonly sprintSpeed: number; // m/s
  readonly catchUpSpeed: number; // m/s
  readonly maxAcceleration: number; // m/s²
  readonly glideDecay: number; // velocity kept per 60 Hz frame with nowhere to go
  readonly followDistance: number; // m behind Inyo
  readonly followHeight: number; // m over Inyo
  readonly side: number; // m to her right, negative is left
  readonly sway: {
    readonly sway: number;
    readonly weave: number;
    readonly swoop: number;
  }; // rad/s of each drift
  readonly catchUpDistance: number; // m
  readonly leash: number; // m, further she is placed back on her slot
  readonly movingAbove: number; // m/s Inyo moves faster than counts as moving
  readonly sprintAbove: number; // m/s
  readonly chaseMargin: number; // times Inyo's speed she flies at least
  readonly aimPark: {
    readonly distance: number;
    readonly height: number;
    readonly side: number;
  }; // m behind the aim camera
  readonly bob: { readonly amplitude: number; readonly frequency: number }; // m, rad/s
  readonly clearance: number; // m over ground and water
  readonly cameraClearance: number; // m the bird keeps from the camera, so it never fills the view
  readonly roam: BirdRoamConfig;
  readonly turn: BirdTurnConfig;
}

export interface BirdPose {
  readonly position: THREE.Vector3; // with the wing-beat bob
  yaw: number; // rad
  roll: number; // rad
  pitch: number; // rad
  turnRate: number; // rad/s
}

export interface BirdRoam {
  readonly target: THREE.Vector3;
  begin(player: THREE.Vector3, velocity: THREE.Vector3): void;
  update(
    delta: number,
    bird: THREE.Vector3,
    player: THREE.Vector3,
    heading: number,
  ): number | null; // m/s, null once the roam hands back to following
}

export interface BoneSteeringConfig {
  readonly spine: readonly string[];
  readonly tail: readonly string[];
  readonly ease: number; // 1/s
  readonly spineYawPerRate: number; // rad of spine lead per rad/s of turn
  readonly maxSpineYaw: number; // rad
  readonly spineRollShare: number; // share of the body bank the spine carries
  readonly maxSpineRoll: number; // rad
  readonly tailYawPerRate: number; // rad of tail sweep per rad/s of turn
  readonly maxTailYaw: number; // rad
}

export interface ForagerConfig {
  readonly toast: string; // shown with each new find
  readonly every: number; // s of play between finds
  readonly retry: number; // s, nothing found, look again this soon
  readonly radius: number; // m from Inyo
  readonly minDistance: number; // m, nearer is what she stands on
  readonly handedOver: number; // m, Inyo this close takes the find
  readonly leash: number; // m, Inyo this far from it drops the find
  readonly perCarried: number; // m of score per item of that food she carries
  readonly lowHearts: number; // health share under which mushrooms win
  readonly mushroomBonus: number; // m of score off a mushroom while hurt
}

export interface FoodFind {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly food: string;
}

export interface MaviEvents {
  foodSpotted: FoodFind;
  foodGone: undefined; // reached, picked, out of range or replaced by nothing
}

export interface MaviSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly torchModel: GLTF;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly forage: Forage;
  readonly healthShare: () => number; // 0 to 1
  readonly carried: (food: string) => number;
  readonly isOpen: (x: number, z: number) => boolean; // unlocked region
  readonly isIndoors: () => boolean; // inside a shrine
  readonly isMarked: () => boolean; // the food pin is still on the map
}

export interface ForagerSetup {
  readonly config: ForagerConfig;
  readonly forage: Forage;
  readonly events: EventEmitter<MaviEvents>;
  readonly healthShare: () => number;
  readonly carried: (food: string) => number;
  readonly isOpen: (x: number, z: number) => boolean;
  readonly isIndoors: () => boolean;
  readonly isMarked: () => boolean;
}

export type RevaOrder = 'hunt' | 'stay';

export interface BatGuardConfig {
  readonly radius: number; // m Inyo to the pack centre: the swarm is hers to fight
  readonly askAt: number; // s into the encounter Inyo is asked
  readonly answerTime: number; // s before Stay is taken
  readonly calm: number; // s without an attacking swarm before the next is a new encounter
  readonly huntEvery: number; // s between dives on Hunt
  readonly guardEvery: number; // s between dives on Stay
  readonly guardNear: number; // m pack to Inyo: a charge this close is met on Stay
  readonly retryAfter: number; // s after a missed dive
  readonly diveSpeed: number; // m/s
  readonly diveAcceleration: number; // m/s², tight enough to hit a weaving bat
  readonly diveResponse: number; // 1/s, how fast she reaches dive speed
  readonly diveCeiling: number; // m above Inyo's feet the stoop aims at most
  readonly leadMax: number; // s she leads her mark by
  readonly strikeAt: number; // m owl to bat: talons connect
  readonly strikePass: number; // m, a closest pass this near that opens again also counts
  readonly passMargin: number; // m past the closest pass that counts as opening again
  readonly maxDive: number; // s a stoop may run on top of its flight time
  readonly diveSlack: number; // times the straight flight time a stoop is given
  readonly recoverTime: number; // s pulling up and away
  readonly recoverSide: number; // m beside Inyo she swoops back to
  readonly recoverHeight: number; // m above Inyo's feet
  readonly recoverReach: number; // m from that spot the pull-out ends early
  readonly recoverSlowFrom: number; // m from that spot she starts easing off
  readonly fightLeash: number; // m during and just after a fight
  readonly fightMemory: number; // s after the last attacking swarm the fight leash holds
}

export interface RevaEvents {
  asked: undefined; // a swarm is on Inyo; answer with hunt or stay
  dove: undefined;
  struck: boolean; // a bat was killed
}

export interface RevaSetup {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly torchModel: GLTF;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly bats: Bats;
}

export interface RevaGuardSetup {
  readonly config: BatGuardConfig;
  readonly flight: BirdFlight;
  readonly player: BirdTarget;
  readonly bounds: FlightBounds;
  readonly bats: Bats;
  readonly events: EventEmitter<RevaEvents>;
  readonly recoverSpeed: number; // m/s pulling away after a dive
}

export interface TorchAttach {
  readonly bone: string;
  readonly position: readonly [number, number, number]; // m in the bone's frame
  readonly rotation: readonly [number, number, number]; // rad, on top of the basis
  readonly basis:
    | readonly [
        readonly [number, number, number],
        readonly [number, number, number],
        readonly [number, number, number],
      ]
    | null; // torch x, y, z axes in the bone's frame
  readonly grip: number; // 0 at the cut end to 1 at the tip, where the beak holds it
}

export interface TorchConfig {
  readonly lightOn: { readonly from: number; readonly to: number }; // h, fading in
  readonly lightOff: { readonly from: number; readonly to: number }; // h, fading out
  readonly glowRate: number; // 1/s
  readonly shown: number; // glow under this hides the torch
  readonly stickLength: number; // m
  readonly flame: {
    readonly width: number; // m on screen at the flame's distance
    readonly height: number; // m
    readonly body: readonly [number, number, number]; // linear rgb
    readonly core: readonly [number, number, number];
  };
  readonly ember: { readonly colour: number; readonly strength: number };
  readonly light: {
    readonly colour: number;
    readonly intensity: number;
    readonly distance: number; // m
    readonly decay: number;
    readonly lift: number; // m along the bird's up, off her feathers
  };
  readonly flicker: readonly (readonly [number, number, number])[]; // amplitude, rad/s, phase
}

export interface PetTorchSetup {
  readonly scene: THREE.Scene; // holds the light, so the scene's light count never changes
  readonly model: GLTF;
  readonly bird: THREE.Object3D;
  readonly attach: TorchAttach;
}
