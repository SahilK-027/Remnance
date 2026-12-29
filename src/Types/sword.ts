import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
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
  readonly isSpin: boolean;
}

export interface SwordHit {
  readonly from: number; // clip time when the blade starts to land
  readonly to: number;
  readonly ahead: number;
  readonly radius: number;
  readonly hits: number; // health it takes from a wolf, in Kuma's blows
  readonly shove: number;
}

type Range = readonly [number, number];

export interface SlashLook {
  readonly on: Range; // clip times the slash builds up over
  readonly off: Range; // clip times it eases out over, while the blade still moves
  readonly flareOn: Range;
  readonly flareOff: Range;
  readonly life: number;
  readonly reach: { readonly from: number; readonly to: number }; // how far it drifts out past the blade
  readonly reachBy: Range; // clip times the reach grows over
  readonly full: number; // 0 only a thin glowing line, 1 also the torn sheet, vapour and most embers
}

export interface SwordSwing {
  readonly look: SlashLook;
  readonly time: number; // clip time
  readonly blow: number;
}

export interface SlashSample {
  readonly base: THREE.Vector3;
  readonly tip: THREE.Vector3;
  time: number;
  age: number;
  strength: number;
  distance: number; // the tip's way when the blade passed here
  run: number; // the part of it on which the slash showed
  reach: number;
}

export interface SwordCut {
  readonly clip: SwordClip;
  readonly next: number; // clip time when the following cut may start
  readonly length: number;
  readonly coil: SwordCoil; // the wind-up that starts where this cut leaves the blade
  readonly hit: SwordHit;
  readonly slash: SlashLook;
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
  readonly pace?: number; // speed of its cuts, as fast as the sword's when missing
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
  readonly lock: FoeLock & {
    readonly flier: { readonly within: number; readonly margin: number };
  };
  readonly aim: FoeAim & {
    readonly flierWithin: number;
    readonly stop: number;
    readonly speed: number;
    readonly leastSpeed: number;
    readonly toward: number;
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
    readonly slash: SlashLook;
  };
  readonly pace: {
    readonly cut: number;
    readonly sprintCut: number;
    readonly back: number;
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
  readonly slash: {
    readonly blade: { readonly from: number; readonly to: number };
    readonly speed: Range;
    readonly flare: {
      readonly height: number;
      readonly width: number;
      readonly length: number;
      readonly least: number;
      readonly fade: number;
    };
    readonly embers: {
      readonly max: number;
      readonly speed: Range;
      readonly rate: { readonly slim: number; readonly full: number };
      readonly life: Range;
      readonly size: Range;
      readonly drag: Range;
      readonly spread: number;
      readonly rise: Range;
    };
  };
}

export type SwordFoe =
  | {
      readonly isFlier: false;
      readonly isChased: boolean; // false while it jumps clear, she only turns to it
      readonly spot: FoeSpot; // live, moves with the animal
    }
  | {
      readonly isFlier: true; // it flies at her, she only turns to it
      readonly isChased: false;
      readonly spot: THREE.Vector3;
    };

export interface SwordSetup {
  readonly player: Player;
  readonly isHeld: () => boolean; // the attack key or button is still down
  readonly forms: readonly [SwordForm, ...SwordForm[]]; // the looks it can take, one shown at a time
  readonly clips: readonly THREE.AnimationClip[];
  readonly findFoe: (look: FoeLook) => SwordFoe | null;
}

export interface SwordControlEvents {
  escaped: undefined; // the player freed the pointer with Esc
}

export interface SwordSwung {
  readonly clip: SwordClip;
  readonly sound: SoundName;
}

export interface SwordEvents {
  struck: SwordBlow;
  drawn: SoundName;
  interrupted: undefined; // put away because both hands are needed
  swung: SwordSwung;
  spinDenied: undefined; // held for a spin without the stamina
}
