import type * as THREE from 'three';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type WaterSpray from '../Game/World/Water/WaterSpray';

export type Span = readonly [from: number, to: number];

export interface DropsConfig {
  readonly count: number;
  readonly out: Span;
  readonly up: Span;
  readonly size: Span;
  readonly ring: number;
}

export interface DropsThrow extends DropsConfig {
  readonly x: number;
  readonly y?: number; // the water surface when left out
  readonly z: number;
  readonly carryX?: number;
  readonly carryZ?: number;
  readonly scale?: number; // × out, up and size
  readonly delay?: number;
}

export interface RingConfig {
  readonly delay?: number;
  readonly radius: number;
  readonly speed: number;
  readonly width: number;
  readonly life: number;
}

export interface FoamRing extends RingConfig {
  readonly x: number;
  readonly z: number;
  readonly yaw?: number;
  readonly arc?: number; // half angle kept behind the swimmer, a whole ring without it
}

export interface ChurnConfig {
  readonly delay?: number;
  readonly radius: number;
  readonly width: number;
  readonly life: number;
}

export interface FoamPatch extends ChurnConfig {
  readonly x: number;
  readonly z: number;
}

export interface SplashLook {
  readonly crown?: number; // share of the low skirt of drops
  readonly drops?: number; // share of the tall burst
  readonly carryX?: number;
  readonly carryZ?: number;
  readonly life?: number;
}

export interface ContactLook {
  readonly hull: readonly [halfWidth: number, halfLength: number];
  readonly waist?: number; // half width between hips and shoulders, for an animal
  readonly width: number;
  readonly reach: number;
  readonly count: number;
}

export interface WakeLook {
  readonly half: number;
  readonly speed: number;
  readonly width: number;
  readonly life: number;
  readonly head: number;
  readonly torn?: number; // 1 ragged, 0 smooth edges
  readonly opacity?: number;
  readonly isSoftStart?: boolean; // grows from a hair instead of a blunt end
}

export interface RoadsConfig {
  readonly behind: number;
  readonly side: number;
  readonly half: number;
  readonly grow: number;
  readonly life: number;
  readonly cell: number;
}

export interface RoadsLook extends RoadsConfig {
  readonly bladeStep: number; // travel between two blades
}

export interface BowWaveLook {
  readonly half: number;
  readonly long: number;
  readonly width: number;
}

export interface SprayWall {
  readonly turnBack: (position: THREE.Vector3, velocity: THREE.Vector3) => void;
}

export interface BoatWakeConfig {
  readonly fullSpeed: number;
  readonly hullAhead: number;
  readonly rest: ContactLook;
  readonly lines: readonly (WakeLook & { readonly ahead: number })[];
  readonly roads: RoadsConfig;
  readonly bowWave: BowWaveLook;
  readonly bowDrops: {
    readonly from: number;
    readonly rate: number;
    readonly ahead: number;
    readonly side: number;
    readonly carry: number;
    readonly away: number;
    readonly drops: DropsConfig;
  };
  readonly stop: { readonly sooner: number; readonly slowing: number };
  readonly blades: number;
  readonly entry: DropsConfig & { readonly every: number };
  readonly lift: DropsConfig & { readonly back: number };
  readonly patch: {
    readonly radius: Span;
    readonly width: number;
    readonly life: Span;
  };
  readonly drip: {
    readonly time: number;
    readonly every: number;
    readonly drop: DropsConfig;
    readonly ring: RingConfig;
  };
}

export interface TrailChurn {
  readonly every: number;
  readonly back: Span;
  readonly side: number;
  readonly radius: Span;
  readonly width: number;
  readonly life: Span;
}

export interface SwimLook {
  readonly speed: number;
  readonly half: number;
  readonly ahead: number;
  readonly contact: ContactLook | null;
  readonly contactAhead: number;
  readonly width: number;
  readonly spread: number;
  readonly life: number;
  readonly head: number;
  readonly strength: number;
  readonly stroke: number; // between strokes, 0 for none
  readonly strokeDrops: number;
  readonly churn: TrailChurn | null;
  readonly bow: TrailChurn | null;
}

export interface WadeLook {
  readonly speed: number;
  readonly size: number;
  readonly width: number;
  readonly contact: ContactLook;
  readonly isCalm: boolean;
}

export type SplashSize = Required<Pick<SplashLook, 'crown' | 'drops'>>;

export interface WaterFoamConfig {
  readonly color: number;
  readonly brightest: number;
  readonly dropGlow: number;
  readonly dropGlowStrength: number;
  readonly lift: number;
  readonly travel: number;
  readonly maxDecals: number;
  readonly maxContacts: number;
  readonly spareContacts: number;
  readonly trail: {
    readonly samples: number;
    readonly every: number;
    readonly jump: number;
  };
  readonly splash: {
    readonly life: number;
    readonly ring: { readonly radius: number; readonly width: number };
    readonly crown: DropsConfig;
    readonly drops: DropsConfig;
    readonly after: Required<RingConfig>;
  };
  readonly dive: {
    readonly basinShare: number;
    readonly splash: SplashSize;
    readonly column: DropsConfig & { readonly delay: number };
    readonly ring: RingConfig;
    readonly rise: { readonly churn: ChurnConfig; readonly ring: RingConfig };
  };
  readonly arrow: {
    readonly size: { readonly min: number; readonly max: number };
    readonly carry: number;
  };
  readonly swim: Readonly<
    Record<
      'inyo' | 'inyoFast' | 'inyoWade' | 'horo' | 'kuma' | 'duck' | 'duckFast',
      SwimLook
    >
  >;
  readonly freestyle: {
    readonly hand: SplashSize & {
      readonly size: number;
      readonly ahead: number;
      readonly carry: number;
    };
    readonly foot: DropsConfig & { readonly carry: number };
  };
  readonly wade: Readonly<Record<'inyo' | 'horo' | 'kuma', WadeLook>>;
  readonly boat: BoatWakeConfig;
}

export interface FoamUniforms {
  readonly uFoamNoise: THREE.IUniform<THREE.Texture>;
  readonly uFoamWeb: THREE.IUniform<THREE.Texture>;
  readonly uFoamColor: THREE.IUniform<THREE.Color>;
  readonly uFoamTime: THREE.IUniform<number>;
  readonly uFoamTravel: THREE.IUniform<number>;
  readonly uFoamLift: THREE.IUniform<number>;
  readonly uWaterLevel: THREE.IUniform<number>;
  readonly uFoamPool: THREE.IUniform<THREE.Vector3>;
}

export interface FoamBasin {
  readonly x: number;
  readonly z: number;
  readonly radius: number; // no foam past it
}

export interface WaterFoamSetup {
  readonly noise: THREE.Texture;
  readonly web: THREE.Texture;
  readonly spray: WaterSpray;
}

export interface TrailSample {
  x: number;
  z: number;
  sideX: number; // unit vector to the left of the way
  sideZ: number;
  time: number;
  distance: number;
  strength: number;
  left: number; // strength of each side, the same without two sources
  right: number;
  hurry: number; // extra age, for foam that has to fade sooner
}

export interface FoamContact {
  readonly set: (x: number, z: number, yaw: number, strength: number) => void;
  readonly setArm: (arm: SwimArm) => void;
}

export interface ContactBody {
  x: number;
  z: number;
  yaw: number;
  wanted: number; // strength asked for, 1 at rest and 0 at speed
  strength: number; // eased towards it
  isStill: boolean;
  turns: number[] | null; // newest turn of each ring, null without arms
}

export interface SwimArmPoint {
  side: number; // from the middle of the body, never negative
  ahead: number; // in front of the contact's centre
}

export interface SwimArm {
  readonly elbow: SwimArmPoint;
  readonly hand: SwimArmPoint;
}

export interface SwimFoamPlace {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly isSwimming: boolean;
  readonly arm?: SwimArm; // both arms stroke alike, so one stands for both
}

export interface WadeFoamSetup {
  readonly foam: WaterFoam;
  readonly look: WadeLook;
  readonly feet: readonly THREE.Object3D[];
}

export interface WadeStep {
  readonly x: number;
  readonly z: number;
  readonly yaw: number;
  readonly speed: number;
  readonly isFront: boolean;
  readonly scale?: number; // times the look's size, 1 when left out
}
