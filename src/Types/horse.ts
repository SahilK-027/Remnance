import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type Player from '../Game/Entities/Player/Player';
import type NavGrid from '../Game/Sim/Navigation/NavGrid';
import type Horse from '../Game/Systems/Horse/Horse';
import type HorsePath from '../Game/Systems/Horse/HorsePath';
import type LandingDust from '../Game/World/Dust/LandingDust';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterSpray from '../Game/World/Water/WaterSpray';
import type { TimeRange, TurnBendConfig } from './animals';
import type { FootSurface } from './audio';
import type { HorseSave } from './save';

export type HorseClip =
  | 'idle'
  | 'lookAround'
  | 'graze'
  | 'walk'
  | 'trot'
  | 'gallop'
  | 'swim'
  | HorseTrick;

export type HorseTrick = 'rear' | 'jump';

export type HorseGait = 'walk' | 'trot' | 'gallop' | 'swim';

export interface HorseGaitConfig {
  readonly stride: number; // m/s the hooves travel at normal playback, after scaling
  readonly minRate: number; // × slowest playback
  readonly maxRate: number; // × fastest playback, past it the hooves slide a little
  readonly beats: readonly number[]; // share of the clip at which each hoof lands
}

export interface HorseTrickConfig {
  readonly fade: number; // s in and out of the clip
  readonly exitPhase: number; // share of the next gait's clip it hands over to
  readonly beats: readonly number[]; // share of the clip at which hooves land
}

export interface HorsePrint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly heading: number; // rad, atan2(dz, dx) of his forward
  readonly length: number; // m, half the print's length
  readonly width: number; // m, half its width
  readonly speed: number; // m/s he moves at
}

export interface HorseStartConfig {
  readonly isUnlocked: boolean;
}

export interface HorseConfig {
  readonly name: string;
  readonly scale: number;
  readonly interactRadius: number;
  readonly seat: readonly [number, number, number];
  readonly seatBone: string;
  readonly speed: {
    readonly trot: number;
    readonly gallop: number;
    readonly swim: number;
    readonly wade: number;
    readonly turning: number;
  };
  readonly stamina: {
    readonly max: number;
    readonly gallopDrain: number;
    readonly regenDelay: number;
    readonly regenRate: number;
    readonly exhaustedRegenScale: number;
  };
  readonly acceleration: number;
  readonly braking: number;
  readonly turnRate: { readonly slow: number; readonly fast: number };
  readonly turnEase: number;
  readonly lean: number;
  readonly gaits: Readonly<Record<HorseGait, HorseGaitConfig>>;
  readonly tricks: Readonly<Record<HorseTrick, HorseTrickConfig>>;
  readonly prints: {
    readonly band: number;
    readonly size: number;
    readonly depth: number;
  };
  readonly dust: { readonly from: number };
  readonly spray: {
    readonly minDepth: number;
    readonly strength: { readonly min: number; readonly max: number };
    readonly carry: number;
    readonly plunge: {
      readonly strength: number;
      readonly ahead: number;
      readonly side: number;
    };
  };
  readonly roam: {
    readonly pause: TimeRange;
    readonly steps: { readonly min: number; readonly range: number };
    readonly radius: number;
    readonly arc: number;
    readonly speed: number;
    readonly creep: number;
    readonly ease: number;
    readonly turn: number;
    readonly giveUp: number;
    readonly dryness: number;
    readonly waitNear: number;
    readonly faceWithin: number;
    readonly faceChance: number;
    readonly look: { readonly within: number; readonly arc: number };
    readonly idlePause: TimeRange;
    readonly grazeChance: number;
  };
  readonly rearBraking: number;
  readonly jump: {
    readonly minSpeed: number;
    readonly acceleration: number;
    readonly distance: number;
    readonly runUp: number;
    readonly clears: number;
    readonly maxStep: number;
  };
  readonly walkBelow: number;
  readonly trotBelow: number;
  readonly gaitMargin: number;
  readonly fade: number;
  readonly idlePause: TimeRange;
  readonly riderRestCycle: number;
  readonly floatDepth: number;
  readonly wadeDepth: number;
  readonly body: {
    readonly width: number;
    readonly height: number;
    readonly length: number;
    readonly centre: number;
  };
  readonly feetSpan: number;
  readonly feetSide: number;
  readonly maxLift: number;
  readonly levelOff: {
    readonly spread: number;
    readonly delay: number;
    readonly speed: number;
    readonly reach: number;
    readonly giveUp: number;
  };
  readonly call: {
    readonly hintPast: number;
    readonly answerAfter: number;
    readonly reach: number;
    readonly radii: readonly number[];
    readonly seenReach: number;
    readonly limit: number;
    readonly slowing: number;
    readonly grace: number;
    readonly hurries: number;
    readonly lostPast: number;
    readonly nearRadii: readonly number[];
    readonly seenPast: number;
    readonly searches: number;
    readonly goalSnap: number;
    readonly stopAt: number;
    readonly gallopPast: number;
    readonly easeRate: number;
    readonly corner: number;
    readonly replan: number;
    readonly stuckAfter: number;
    readonly avoid: number;
    readonly stuckWithin: number;
    readonly moves: number;
  };
  readonly heightRate: number;
  readonly settleRate: number;
  readonly maxPitch: number;
  readonly path: {
    readonly nose: number;
    readonly sides: number;
    readonly rayHeights: readonly number[];
    readonly floorNormal: number;
    readonly stepUp: number;
    readonly sample: number;
    readonly maxRise: number;
    readonly maxDrop: number;
    readonly bank: { readonly height: number; readonly reach: number };
    readonly detours: readonly number[];
    readonly minClear: number;
    readonly seaRadius: number;
  };
  readonly shore: {
    readonly directions: number;
    readonly step: number;
    readonly reach: number;
    readonly searches: number;
    readonly retry: number;
    readonly rest: number;
    readonly speed: number;
    readonly easeRate: number;
  };
  readonly dismount: {
    readonly side: number;
    readonly back: number;
    readonly maxStep: number;
  };
  readonly promptAfter: number;
  readonly animateWithin: number;
  readonly startDistance: number;
  readonly cameraDrop: number;
  readonly bend: TurnBendConfig;
}

export interface HorseFoot {
  readonly along: number; // m ahead of the centre
  readonly side: number; // m left of the centre line
  ground: number; // m, height under the foot, less the body's tip there
  lift: number; // m the leg bends to stand on it
}

export interface HorseCourse {
  yaw: number; // rad, heading to the next corner
  distance: number; // m still to go, straight
}

export interface HorseCallSetup {
  readonly player: Player;
  readonly path: HorsePath;
  readonly navGrid: NavGrid;
  readonly camera: THREE.Camera;
}

export interface HorseTracksSetup {
  readonly horse: Horse;
  readonly prints: readonly (HoofPrinter | null)[];
  readonly dust: LandingDust | null;
  readonly spray: WaterSpray | null;
  readonly surfaceAt: (x: number, y: number, z: number) => FootSurface;
}

export interface HoofPrinter {
  addHoof(
    x: number,
    z: number,
    heading: number,
    length: number,
    width: number,
    depth: number,
  ): void;
}

export interface HorseEvents {
  mounted: undefined;
  dismounted: undefined;
  reared: undefined;
  jumped: undefined;
  landed: undefined;
  called: undefined; // Inyo whistled
  answered: undefined; // he is on his way
  unreachable: undefined; // no way to where she stands
  hoof: { x: number; y: number; z: number; strength: number };
  printed: HorsePrint;
  plunged: number; // m/s as he starts to swim
}

export interface HorseKeepOut {
  readonly x: number;
  readonly z: number;
  readonly radius: number; // m his nose stays out of
}

export interface HorsePathSetup {
  readonly physics: Physics;
  readonly heightField: HeightField;
  readonly player: Player;
  readonly shrines: readonly HorseKeepOut[];
}

export interface HorseSetup {
  readonly scene: THREE.Scene;
  readonly physics: Physics;
  readonly input: Input;
  readonly player: Player;
  readonly heightField: HeightField;
  readonly shrines: readonly HorseKeepOut[];
  readonly model: GLTF;
  readonly navGrid: NavGrid; // the swimmers' copy, he crosses water
  readonly camera: THREE.Camera;
  readonly save: HorseSave | null;
  readonly isOpen: (x: number, z: number) => boolean; // in an unlocked region
}
