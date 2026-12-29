import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type WildWolves from '../Game/Entities/Wolves/WildWolves';
import type WolfBrain from '../Game/Entities/Wolves/WolfBrain';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type FightView from '../Game/Systems/FightView/FightView';
import type WildFire from '../Game/World/Fire/WildFire';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange } from './animals';
import type { Wolf, WolfCoat, WolfDownedSave, WolfTarget } from './wolves';

export type KiroOrder = 'sic' | 'stay';
export type KiroPreyKind = 'rabbit' | 'crab' | 'turtle' | 'deer';
export type KiroGait = 'Walk' | 'Trot' | 'Run';
export type KiroFightStep =
  | 'close'
  | 'circle'
  | 'rush'
  | 'windup'
  | 'lunge'
  | 'pin'
  | 'recover'
  | 'hurt'
  | 'back';

export interface KiroConfig {
  readonly slotBack: number; // m behind Inyo, level with her, never ahead
  readonly slotSide: number;
  readonly headingFollow: number;
  readonly startDistance: number;
  readonly stopDistance: number;
  readonly nearDistance: number;
  readonly startSpeed: number;
  readonly catchUp: number; // m/s extra per m off his slot
  readonly boost: number; // m/s² extra acceleration on top of the wild wolves' body
  readonly maxSpeed: number;
  readonly teleportFar: number;
  readonly farPatience: number;
  readonly teleportMax: number;
  readonly lostTime: number;
  readonly apart: { readonly height: number; readonly time: number };
  readonly cutOffTime: number;
  readonly lookAt: TimeRange;
  readonly lieAfter: number;
  readonly sprintAbove: number;
  readonly sprintBurst: number;
  readonly run: {
    readonly clipSpeed: number;
    readonly scale: { readonly min: number; readonly max: number };
  };
  readonly trotTop: number; // times the Trot clip speed, his fastest Trot
  readonly runBehind: number;
  readonly runUntil: number;
  readonly gaitUp: number;
  readonly gaitDown: number;
  readonly pivotFrom: number;
  readonly pivotRate: number;
  readonly pivotAccel: number;
  readonly turnWalk: number;
  readonly howl: {
    readonly chance: number;
    readonly after: TimeRange;
    readonly gap: number;
    readonly dayGap: number;
    readonly restGap: number;
  };
  readonly getUpSpeed: number;
  readonly appearRadius: number;
  readonly watchRadius: number;
  readonly watchPivot: number;
  readonly hp: number;
  readonly hitImmune: number;
  readonly regenDelay: number;
  readonly regenEvery: number;
  readonly wornTime: number;
  readonly ask: {
    readonly glance: TimeRange;
    readonly at: number;
    readonly answerTime: number;
    readonly near: number;
    readonly calm: number; // s without a threat before the next wolf is a new encounter
  };
  readonly guard: {
    readonly near: number;
    readonly kiroNear: number;
    readonly leash: number;
    readonly cooldown: number;
  };
  readonly defend: {
    readonly radius: number;
    readonly leash: number;
    readonly ring: number;
    readonly circleTime: TimeRange;
    readonly circleSpeed: number;
    readonly runSpeed: number;
    readonly lungeFrom: number;
    readonly windupSpeed: number;
    readonly reach: number;
    readonly lock: number;
    readonly pinGap: number;
  };
  readonly hunt: {
    readonly range: number;
    readonly nearRange: number;
    readonly leash: number;
    readonly aimCone: number;
    readonly scanEvery: number;
    readonly speed: number;
    readonly catch: number;
    readonly fear: number;
    readonly giveUp: number;
    readonly lostTime: number; // s without a route before the trail is lost
    readonly dropAt: number;
    readonly carrySpeed: number;
    readonly carryRun: number;
    readonly carryHeight: number;
    readonly after: number;
    readonly mark: {
      readonly markSize: number;
      readonly markLift: Readonly<Record<KiroPreyKind, number>>;
      readonly bob: { readonly height: number; readonly speed: number };
      readonly pulse: { readonly size: number; readonly speed: number };
    };
  };
  readonly errands: {
    readonly every: TimeRange;
    readonly range: TimeRange;
    readonly sniffTime: TimeRange;
    readonly preyLook: number;
    readonly lookTime: TimeRange;
  };
  readonly band: { readonly roughness: number };
  readonly shore: {
    readonly slotSnap: number;
    readonly herSnap: number; // m round Inyo, when none is near the slot
  };
  readonly herStand: number;
  readonly minIsland: number;
  readonly cross: {
    readonly max: number; // m, an open border nearer than this he trots across instead of warping
    readonly minAboveWater: number;
    readonly maxSlope: number;
    readonly borderStrip: number;
    readonly trotScale: number;
    readonly turnRate: number;
  };
  readonly tameRadius: number;
  readonly tameHeight: number;
}

export interface KiroPrey {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KiroPreySource {
  liveNear(x: number, z: number, radius: number, out: KiroPrey[]): void;
  isLive(prey: KiroPrey): boolean;
  killBy(prey: KiroPrey, isCarried: boolean): void;
  isCorpse(prey: KiroPrey): boolean;
  carryTo?(prey: KiroPrey, x: number, y: number, z: number, yaw: number): void;
  dropHere?(prey: KiroPrey): void;
  setPredator(x: number, z: number, radius: number): void;
  clearPredator(): void;
}

export interface KiroQuarry {
  readonly kind: KiroPreyKind;
  readonly source: KiroPreySource;
  readonly prey: KiroPrey;
}

export interface KiroHunt {
  readonly quarry: KiroQuarry;
  time: number;
  lostTime: number; // s without a route
  doneTime: number;
  isCarrying: boolean;
}

export interface KiroFight {
  readonly wolf: Wolf;
  step: KiroFightStep;
  time: number;
  duration: number;
  direction: number; // 1 or -1 round the ring
  yaw: number;
  isGuard: boolean; // one bite then back to her
  pinX: number;
  pinZ: number;
}

export interface KiroAsk {
  readonly pack: object;
  time: number;
  isPut: boolean;
}

export interface KiroErrand {
  readonly kind: 'sniff' | 'prey';
  readonly x: number;
  readonly z: number;
  readonly look: KiroPrey | null; // the rabbit he watches
  time: number;
  walkTime: number;
  isThere: boolean;
  isDown: boolean;
}

export interface KiroSave {
  readonly isTamed: boolean;
  readonly coat: WolfCoat | null;
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly hasWaitedOnShore: boolean;
  readonly downed?: WolfDownedSave | null; // only in older saves, the wolves section holds them now
}

export interface KiroSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly wolves: WildWolves;
  readonly brain: WolfBrain;
  readonly fire: WildFire;
  readonly target: WolfTarget;
  readonly fightView: FightView;
  readonly band: GLTF;
  readonly bandTexture: THREE.Texture;
  readonly markSeenTexture: THREE.Texture;
  readonly markChaseTexture: THREE.Texture;
  readonly camera: THREE.PerspectiveCamera;
  readonly prey: readonly (readonly [KiroPreyKind, KiroPreySource])[];
  readonly isBowOut: () => boolean;
  readonly isAiming: () => boolean;
  readonly pixelHeight: () => number; // drawing buffer height in px
  readonly save: KiroSave | null;
}

export interface KiroEvents {
  tamed: undefined;
  worn: undefined;
  fed: undefined;
  health: number;
  waitsOnShore: undefined;
  spooked: THREE.Vector3Like;
  asked: boolean;
  lostTrail: undefined;
}
