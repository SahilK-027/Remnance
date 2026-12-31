import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { TimeRange } from './animals';
import type { SoundPlayer } from './audio';
import type { SnowLift } from './trails';
import type { WolfShield, WolfTarget } from './wolves';

export type BonkieClip =
  | 'Rise'
  | 'Idle'
  | 'Alert'
  | 'Walk'
  | 'Run'
  | 'Attack'
  | 'Swipe'
  | 'Hit'
  | 'Death';

export type BonkieState =
  | 'buried'
  | 'rising'
  | 'alert'
  | 'fighting'
  | 'attacking'
  | 'staggered'
  | 'digging'
  | 'dying'
  | 'broken' // the pieces still fly
  | 'beaten';

export type BonkiePart =
  | 'skull'
  | 'jaw'
  | 'ribs'
  | 'hips'
  | 'upperArmL'
  | 'upperArmR'
  | 'forearmL'
  | 'forearmR'
  | 'handL'
  | 'handR'
  | 'thighL'
  | 'thighR'
  | 'shinL'
  | 'shinR'
  | 'footL'
  | 'footR';

export interface BonkieSpot {
  readonly x: number;
  readonly z: number;
}

export interface BonkieNest {
  readonly chest: string;
  readonly wakeWithin: number; // of the chest
  readonly rises: readonly BonkieSpot[];
}

export interface BonkieAttack {
  readonly clip: Extract<BonkieClip, 'Attack' | 'Swipe'>;
  readonly length: number; // clip time
  readonly aimUntil: number; // clip time he stops turning after her
  readonly swingAt: number; // clip time the swing is heard
  readonly from: number; // clip time when it starts to land
  readonly to: number;
  readonly ahead: number;
  readonly radius: number;
  readonly within: number; // starts from this close
  readonly step: number; // forward speed while he still aims
  readonly damage: number; // of 6 hearts
}

export interface BonkieHitShape {
  readonly from: string;
  readonly to: string;
  readonly radius: number;
  readonly isHead: boolean;
}

export interface BonkieBurst {
  readonly bone: string;
  readonly along: number; // from the bone's start, along its own up
  readonly power: number;
  readonly width: number;
  readonly above: number; // over the ground before it has broken through
}

export interface BonkieEyesConfig {
  readonly spots: readonly [x1: number, y1: number, x2: number, y2: number]; // px on the texture
  readonly size: readonly [width: number, height: number]; // px on the texture
  readonly textureSize: number;
  readonly glow: number;
  readonly cardSize: number;
  readonly wideColor: number;
  readonly coreColor: number;
  readonly power: { readonly day: number; readonly night: number };
  readonly renderOrder: number;
}

export interface BonkieShatterConfig {
  readonly at: number;
  readonly fall: { readonly bounce: number; readonly grip: number };
  readonly breakAfter: number;
  readonly longest: number;
  readonly skullPush: readonly [number, number, number];
  readonly skullSpin: readonly [number, number, number];
  readonly clubPush: readonly [number, number, number];
  readonly clubSpin: readonly [number, number, number];
  readonly eyesOut: readonly [from: number, to: number];
}

export interface BonkieDustConfig {
  readonly clods: number;
  readonly haze: number;
  readonly stones: number;
  readonly hazeOrder: number;
  readonly colors: Readonly<
    Record<'earth' | 'rock' | 'sand' | 'bone', readonly number[]>
  >;
}

export interface BonkiesConfig {
  readonly isOn: boolean;
  readonly nests: readonly BonkieNest[];
  readonly health: number;
  readonly headHits: number;
  readonly spinHits: number;
  readonly riseApart: number;
  readonly riseGap: number;
  readonly riseBehind: number;
  readonly riseSpeed: number;
  readonly digSpeed: number;
  readonly digRest: number;
  readonly leash: number;
  readonly lostAfter: number;
  readonly climbHeight: number;
  readonly returnHours: number;
  readonly returnBeyond: number;
  readonly alertTime: number;
  readonly speed: {
    readonly run: number;
    readonly walk: number;
    readonly ease: number;
    readonly runFrom: number;
  };
  readonly clipSpeed: { readonly walk: number; readonly run: number };
  readonly turnRate: number;
  readonly steady: {
    readonly way: number;
    readonly spin: number;
    readonly forget: number;
  };
  readonly bodyGap: number;
  readonly matesGap: number;
  readonly ring: {
    readonly radius: number;
    readonly spread: number;
    readonly aside: number;
    readonly sway: number;
    readonly inView: number;
    readonly turn: TimeRange;
    readonly tauntChance: number;
  };
  readonly attackGap: TimeRange;
  readonly smash: BonkieAttack;
  readonly claw: BonkieAttack;
  readonly clawChance: number;
  readonly mateWait: number;
  readonly turnDelay: number;
  readonly stagger: {
    readonly most: number;
    readonly heavyHits: number;
    readonly memory: number;
    readonly length: number;
    readonly speed: number;
    readonly guard: number;
  };
  readonly shove: {
    readonly share: number;
    readonly least: number;
    readonly most: number;
    readonly steady: number; // share of a push that moves him in the middle of an attack
    readonly ease: number;
  };
  readonly shapes: readonly BonkieHitShape[];
  readonly bursts: readonly BonkieBurst[];
  readonly crumbs: readonly string[];
  readonly eyes: BonkieEyesConfig;
  readonly shatter: BonkieShatterConfig;
  readonly dust: BonkieDustConfig;
}

export interface BonkieShardSpan {
  readonly part: BonkiePart;
  readonly corners: readonly number[]; // vertices of the body that stand for the part when it lands
}

export interface BonkieEyeSpot {
  readonly position: THREE.Vector3;
  readonly normal: THREE.Vector3;
}

export interface ThrownPuff {
  readonly at: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly size: number;
  readonly life: number;
  readonly color: THREE.Color;
  readonly drag?: number;
  readonly fall?: number;
  readonly grow?: number;
  readonly stretch?: number;
  readonly alpha?: number;
}

export interface ThrownStone {
  readonly at: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  readonly size: number;
  readonly color: THREE.Color;
  readonly ground: number; // height of the ground it lands on
  readonly life?: number;
  readonly width?: number;
  readonly height?: number;
  readonly depth?: number;
  readonly rest?: number; // height over the ground it comes to lie at
  readonly wait?: number;
}

export interface BonkieBeaten {
  readonly index: number;
  readonly at: number; // game hours
}

export interface BonkiesSave {
  readonly beaten: readonly BonkieBeaten[];
}

export interface BoneDropsSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly model: GLTF;
  readonly isOwned: () => boolean;
  readonly snowLift: SnowLift;
}

export interface BonkieQuarry {
  readonly target: WolfTarget;
  readonly shield: () => WolfShield | null;
}

export interface BonkieStage {
  readonly heightField: HeightField;
  readonly navGrid: NavGrid;
  readonly target: WolfTarget;
  readonly shield: () => WolfShield | null; // the pet Inyo rides, when it fights
  readonly sound: SoundPlayer;
  readonly viewYaw: () => number; // where the camera looks
}

export interface BonkiesSetup extends BonkieStage {
  readonly scene: THREE.Scene;
  readonly model: GLTF;
  readonly weapon: GLTF;
  readonly clods: THREE.Texture;
  readonly gameHours: () => number; // days times 24 plus the hour
  readonly mayRise: () => boolean;
  readonly hasBone: () => boolean;
  readonly snowLift: SnowLift;
  readonly save: BonkiesSave;
}

export interface BonkiesEvents {
  cleared: { readonly chest: string };
  changed: undefined; // one was beaten or came back, worth saving
}
