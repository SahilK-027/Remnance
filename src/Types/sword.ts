import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Player from '../Game/Entities/Player/Player';
import type { AttachTransform } from './archery';
import type { SoundName } from './audio';
import type { FoeAim, FoeLock, FoeLook, FoeSpot, WolfBlow } from './wolves';

export type SwordClip =
  | 'cut1'
  | 'cut2'
  | 'cut3'
  | 'coil'
  | 'coilRun'
  | 'coilLeft'
  | 'coilLow'
  | 'strain'
  | 'spin'
  | 'hold'
  | 'carry';

export type SwordCoil = Extract<SwordClip, `coil${string}`>;

export interface SwordBlow extends WolfBlow {
  readonly low: number; // world heights the blade passes between
  readonly high: number;
}

export interface SwordHit {
  readonly from: number; // clip time when the blade starts to land
  readonly to: number;
  readonly ahead: number;
  readonly radius: number;
  readonly hits: number; // health it takes from a wolf, in Kuma's blows
  readonly shove: number;
}

export interface SwordCut {
  readonly clip: SwordClip;
  readonly next: number; // clip time when the following cut may start
  readonly length: number;
  readonly coil: SwordCoil; // the wind-up that starts where this cut leaves the blade
  readonly hit: SwordHit;
}

export interface SwordSounds {
  readonly draw: SoundName;
  readonly swing: SoundName;
  readonly heavy: SoundName; // the last cut of a combo
  readonly spin: SoundName;
  readonly hit: SoundName;
}

export interface SwordWield {
  readonly seat: AttachTransform;
  readonly power: number; // share of the sword's hits
  readonly shove: number; // share of the sword's shove
  readonly canSpin: boolean;
  readonly sounds: SwordSounds;
}

export interface SwordForm {
  readonly model: GLTF;
  readonly wield: SwordWield;
}

export interface SwordConfig {
  readonly clips: Readonly<Record<SwordClip, string>>;
  readonly bones: {
    readonly hips: string;
    readonly spine: string;
    readonly hand: string;
    readonly legs: readonly string[];
    readonly arm: readonly string[];
  };
  readonly wield: SwordWield;
  readonly cuts: readonly [SwordCut, SwordCut, SwordCut];
  readonly blade: { readonly low: number; readonly high: number };
  readonly lock: FoeLock;
  readonly aim: FoeAim & {
    readonly batWithin: number;
    readonly stop: number;
    readonly speed: number;
    readonly leastSpeed: number;
  };
  readonly tapTime: number;
  readonly chainGrace: number;
  readonly swingLead: number;
  readonly cutFade: number;
  readonly coilFade: number;
  readonly coilReady: Readonly<Record<SwordCoil, number>>;
  readonly spin: {
    readonly length: number;
    readonly travelLength: number;
    readonly next: number;
    readonly fade: number;
    readonly cost: number;
    readonly restTime: number;
    readonly airCoil: number;
    readonly airTime: number;
    readonly hit: SwordHit;
  };
  readonly pace: {
    readonly cut: number;
    readonly sprintCut: number;
    readonly coil: number;
    readonly leap: number;
    readonly leapTime: number;
    readonly land: number;
    readonly landTime: number;
    readonly leapLegs: number;
    readonly tiredCut: number;
  };
  readonly lean: {
    readonly coil: number;
    readonly leap: number;
    readonly bank: number;
    readonly until: number;
    readonly rate: number;
  };
  readonly pose: {
    readonly raiseTime: number;
    readonly lowerTime: number;
    readonly legsTime: number;
    readonly gripTime: number;
    readonly loose: number;
    readonly coilTurn: number;
    readonly turnTime: number;
    readonly tuck: number;
  };
  readonly stowAfter: number;
}

export interface SwordFoe {
  readonly spot: FoeSpot; // live, moves with the animal
  readonly isChased: boolean; // false for one that comes to her, she only turns to it
}

export interface SwordSetup {
  readonly player: Player;
  readonly input: Input;
  readonly forms: readonly [SwordForm, ...SwordForm[]]; // the looks it can take, one shown at a time
  readonly clips: readonly THREE.AnimationClip[];
  readonly isThreatened: () => boolean;
  readonly findFoe: (look: FoeLook) => SwordFoe | null;
}

export interface SwordEvents {
  struck: SwordBlow;
  drawn: SoundName;
  swung: SoundName;
}
