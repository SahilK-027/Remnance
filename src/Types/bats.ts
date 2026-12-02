import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type { BAT_STATE, PACK_PHASE, SWARM_STATE } from '../Config/bats';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange } from './animals';
import type { ArrowKind } from './archery';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

export type BatState = (typeof BAT_STATE)[keyof typeof BAT_STATE];
export type SwarmState = (typeof SWARM_STATE)[keyof typeof SWARM_STATE];
export type PackPhase = (typeof PACK_PHASE)[keyof typeof PACK_PHASE];

interface Range {
  readonly min: number;
  readonly range: number; // added at most
}

export interface BatLookVariant {
  readonly body: number;
  readonly membrane: number;
}

export interface BatsConfig {
  readonly length: number;
  readonly streaming: {
    readonly activeRadius: number;
    readonly activeMargin: number;
  };
  readonly roostHeight: Range;
  readonly roostRadius: Range;
  readonly roostSpeed: number;
  readonly flapRate: {
    readonly roost: number;
    readonly chase: number;
    readonly dive: number;
  };
  readonly aggroRadius: { readonly day: number; readonly night: number };
  readonly aggroHeight: number;
  readonly leashRadius: number;
  readonly loseRadius: number;
  readonly chaseSpeed: number;
  readonly diveSpeed: number;
  readonly diveEvery: TimeRange;
  readonly firstDive: number;
  readonly diveWindup: number;
  readonly chargeTime: number;
  readonly biteCooldown: number;
  readonly biteRadius: number;
  readonly biteBand: { readonly below: number; readonly above: number };
  readonly bitesToKill: number;
  readonly biteHeight: number;
  readonly turnRate: number;
  readonly separation: number;
  readonly separationPush: number;
  readonly pack: {
    readonly radius: number;
    readonly holdDistance: number;
    readonly holdHeight: number;
    readonly windupRise: number;
    readonly windupBack: number;
    readonly overshoot: number;
    readonly gatherReach: number;
    readonly gatherPull: number;
    readonly holdPull: number;
    readonly sway: number;
    readonly swaySpeed: number;
    readonly chargeTighten: number;
    readonly slotPull: number;
    readonly groundClearance: number;
  };
  readonly roostFlyHome: number;
  readonly roostPull: number;
  readonly groundClearance: number;
  readonly hitRadius: number;
  readonly chainSpeed: number;
  readonly chainBurstScale: number;
  readonly lightning: {
    readonly hopTime: number;
    readonly burstScale: number;
    readonly trailTime: number;
  };
  readonly poison: {
    readonly sickTime: TimeRange;
    readonly cloudMinRadius: number;
    readonly cloudMaxRadius: number;
    readonly cloudMargin: number;
    readonly dropBurstScale: number;
    readonly trailTime: number;
  };
  readonly trailEvery: { readonly sick: number; readonly fall: number };
  readonly fallGravity: number;
  readonly fallDrag: number;
  readonly fallPitch: number;
  readonly corpseSlideSlope: number;
  readonly corpseSlideSpeed: number;
  readonly corpseSlideMax: number;
  readonly corpseRestPitch: number;
  readonly corpseClearance: number;
  readonly corpseTime: number;
  readonly corpseGlintEvery: number;
  readonly corpseGlintRadius: number;
  readonly corpseGlintLift: number;
  readonly variety: {
    readonly glideEvery: TimeRange;
    readonly glideTime: TimeRange;
  };
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly refillRetry: number;
  readonly collectRadius: number;
  readonly maxDelta: number;
  readonly look: {
    readonly variants: readonly BatLookVariant[];
    readonly veinColor: number;
    readonly eyeColor: number;
    readonly eye: { readonly day: number; readonly night: number };
    readonly eyeSprite: { readonly day: number; readonly night: number };
    readonly eyeSpriteSize: number;
    readonly eyeOffset: { readonly forward: number; readonly up: number };
    readonly veinNight: number;
    readonly rimDay: number;
    readonly rimNight: number;
    readonly outline: number;
    readonly outlineWidth: number;
  };
}

export interface BatBody {
  readonly holder: THREE.Group; // world pose: position, then yaw, pitch, roll
  readonly meshes: THREE.Mesh[]; // lit skin, the dropdown and dissolve swap these
  readonly model: THREE.Object3D;
  readonly eyes: THREE.Sprite;
  readonly mixer: THREE.AnimationMixer;
  readonly action: THREE.AnimationAction;
}

export interface Bat extends BatBody {
  readonly index: number;
  readonly swarm: Swarm;
  readonly clock: StateClock<BatState>;
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3; // m/s
  readonly slot: THREE.Vector3; // place in the pack, inside the unit ball
  readonly flapMultiplier: number;
  yaw: number; // rad, 0 faces +Z
  pitch: number; // rad, nose down is positive
  roll: number; // rad
  spin: number; // rad/s of roll while falling
  angle: number; // rad round the roost
  readonly direction: number; // 1 or -1 round the roost
  readonly radiusShare: number; // of the roost radius range
  readonly heightShare: number; // of the roost height range
  bob: number; // rad
  glide: number; // s left holding the wings spread
  glideIn: number; // s until the next glide
  dieIn: number; // s until a spreading arrow effect reaches it, below 0 when none is coming
  dieKind: ArrowKind;
  chainFrom: Bat | null; // lightning: the bat the bolt jumps from
  trail: number; // s of fumes or arcs left to shed
  trailIn: number; // s until the next fume or arc
  slide: number; // s spent sliding downhill
  timer: number; // s until a corpse vanishes
  glintIn: number; // s until the next corpse glint
}

export interface Swarm {
  readonly index: number;
  readonly x: number;
  readonly z: number;
  readonly groundY: number; // m
  readonly members: Bat[];
  readonly centre: THREE.Vector3; // pack centre while attacking
  readonly centreVelocity: THREE.Vector3; // m/s
  readonly chargeDirection: THREE.Vector3;
  readonly clock: StateClock<SwarmState>;
  phase: PackPhase;
  phaseTime: number; // s left in the phase
  nextHold: number; // s the next hold lasts
  sway: number; // rad
  hasBitten: boolean; // this charge already bit
  isActive: boolean;
  timer: number; // s until a wiped swarm respawns
  refill: number; // s until shot-down bats come back, 0 when none are owed
}

export interface BatsEvents {
  engaged: undefined;
  wingPicked: undefined;
}

export interface BatsSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly placement: PlacementSet;
  readonly model: GLTF;
  readonly eyeTexture: THREE.Texture;
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly maxHearts: number;
  readonly hour: () => number;
  readonly sunrise: number; // h
  readonly sunset: number; // h
  readonly snowLift: () => number;
  readonly canBite: () => boolean; // false while Inyo is down
  readonly bite: (damage: number, x: number, z: number) => boolean; // true when the bite landed
}

export interface BatEffects {
  spawnBurstInAir(point: THREE.Vector3, kind: ArrowKind, scale: number): void;
  spawnChainBolt(start: THREE.Vector3, end: THREE.Vector3): void;
  spawnPoisonCloud(center: THREE.Vector3, radius: number): void;
  emitFumes(point: THREE.Vector3, count: number): void;
  emitZaps(point: THREE.Vector3, direction: THREE.Vector3, count: number): void;
  emitSparkles(
    point: THREE.Vector3,
    direction: THREE.Vector3,
    count: number,
  ): void;
}
