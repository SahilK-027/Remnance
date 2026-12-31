import type * as THREE from 'three';
import type { HERON_STATE } from '../Config/herons';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type WaterFoam from '../Game/World/Water/WaterFoam';
import type { AnimalStreamingConfig, FearRadius } from './animals';
import type { SoundPosition } from './audio';
import type { BloodPoolSpawner } from './blood';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';
import type { SnowLift } from './trails';
import type { FoamRing, SplashSize } from './waterFoam';

export type HeronState = (typeof HERON_STATE)[keyof typeof HERON_STATE];

export type HeronClipName =
  | 'idle'
  | 'alert'
  | 'walk'
  | 'drink'
  | 'takeoff'
  | 'fly'
  | 'land'
  | 'death';

export interface HeronSite {
  readonly x: number; // a shore spot by inland water
  readonly z: number;
  readonly nearKoi: boolean;
}

export interface Heron {
  readonly index: number;
  readonly flock: HeronFlock;
  readonly holder: THREE.Group;
  readonly model: THREE.Object3D;
  readonly mixer: THREE.AnimationMixer;
  readonly actions: Record<HeronClipName, THREE.AnimationAction>;
  readonly material: THREE.MeshLambertMaterial;
  readonly bodyBone: THREE.Object3D | null;
  readonly neckBones: readonly THREE.Object3D[]; // up to the head
  readonly clock: StateClock<HeronState>;
  current: HeronClipName;
  x: number;
  y: number;
  z: number;
  yaw: number;
  bank: number;
  pitch: number;
  speed: number;
  targetX: number;
  targetZ: number;
  timer: number;
  delay: number;
  offsetX: number;
  offsetZ: number;
  startX: number;
  startY: number;
  startZ: number;
  animationTime: number;
  wantsDrink: boolean;
  fall: number;
  bled: boolean;
  floatTime: number; // since its body fell in water, below 0 before
  impact: number; // share of a full plunge
  hits: number; // taken since it came back
  react: number; // time before it notices Inyo, below 0 when not counting
  readonly wariness: number;
  solo: boolean;
  haste: number;
  veer: number;
  cruiseHeight: number;
  cruiseSpeed: number;
  glide: number;
}

export interface HeronFlock {
  readonly index: number;
  readonly members: Heron[];
  site: number;
  isActive: boolean;
  alert: number;
  quiet: number;
  stay: number;
}

export interface HeronsConfig {
  readonly length: number;
  readonly seed: number;
  readonly sites: {
    readonly step: number;
    readonly innerRadius: number;
    readonly shoreMin: number;
    readonly shoreMax: number;
    readonly waterDepth: number;
    readonly maxSlope: number;
    readonly minShoreCells: number;
    readonly roomRadius: number;
    readonly steepSlope: number;
    readonly borderMargin: number;
    readonly koiReach: number;
    readonly spacing: number;
    readonly count: number;
  };
  readonly flocks: { readonly koi: number; readonly other: number };
  readonly flockSize: { readonly min: number; readonly range: number };
  readonly spread: number;
  readonly roam: number;
  readonly borderMargin: number;
  readonly personalSpace: number;
  readonly streaming: AnimalStreamingConfig;
  readonly ground: {
    readonly wadeDepth: number;
    readonly bankHeight: number;
    readonly drinkHeight: number;
  };
  readonly idleTime: { readonly min: number; readonly range: number };
  readonly walkChance: number;
  readonly drinkChance: number;
  readonly soloChance: number;
  readonly callChance: number;
  readonly callGap: { readonly min: number; readonly range: number };
  readonly solo: {
    readonly reach: { readonly min: number; readonly range: number };
    readonly height: number;
    readonly speed: number;
  };
  readonly reaction: { readonly min: number; readonly range: number };
  readonly calmRate: number;
  readonly wariness: { readonly min: number; readonly range: number };
  readonly rateSpread: number;
  readonly walkSpeed: number;
  readonly walkReach: number;
  readonly turnRate: number;
  readonly alertRadius: FearRadius;
  readonly fleeRadius: FearRadius;
  readonly calmTime: number;
  readonly takeoffDelay: { readonly min: number; readonly range: number };
  readonly takeoffHeed: number;
  readonly haste: { readonly min: number; readonly range: number };
  readonly stay: { readonly min: number; readonly range: number };
  readonly hopRange: { readonly min: number; readonly max: number };
  readonly takeoff: {
    readonly liftAt: number;
    readonly climb: number;
    readonly speed: number;
  };
  readonly flight: {
    readonly speed: number;
    readonly speedSpread: number;
    readonly height: number;
    readonly heightSpread: number;
    readonly veer: number;
    readonly turnRate: number;
    readonly bank: number;
    readonly glideDistance: number;
    readonly approachSpeed: number;
    readonly approachHeight: number;
  };
  readonly landing: { readonly touchdown: number };
  readonly fade: number;
  readonly hitRadius: number;
  readonly neckRadius: number;
  readonly bladeRadius: number;
  readonly hitsToKill: number;
  readonly arrowSeatDepth: number;
  readonly gravity: number;
  readonly floatDepth: number;
  readonly snowRise: number;
  readonly plunge: {
    readonly after: number;
    readonly depth: number;
    readonly sink: number;
    readonly rate: number;
    readonly speed: number;
  };
  readonly bob: { readonly height: number; readonly rate: number };
  readonly splash: {
    readonly size: readonly [number, number];
    readonly look: SplashSize;
    readonly rings: readonly number[];
    readonly ring: Omit<FoamRing, 'x' | 'z'>;
  };
  readonly corpseTime: number;
  readonly respawnTime: number;
  readonly respawnMinDistance: number;
  readonly collectRadius: number;
  readonly tint: {
    readonly morphs: readonly HeronMorph[];
    readonly value: number;
    readonly plumageLuma: number;
    readonly plumageSaturation: readonly [number, number];
  };
}

export interface HeronMorph {
  readonly color: string; // sRGB plumage colour at average texture brightness
  readonly flatten: number; // 0 keeps the texture's feather shading, 1 evens it out
  readonly weight: number;
}

export interface HeronsSetup {
  readonly scene: THREE.Scene;
  readonly heightField: HeightField;
  readonly regions: Regions;
  readonly model: {
    readonly scene: THREE.Object3D;
    readonly animations: readonly THREE.AnimationClip[];
  };
  readonly koiPlacement: PlacementSet;
  readonly snowLift: SnowLift;
  readonly foam: WaterFoam | null;
  readonly cooldowns: Readonly<Record<string, number>>;
  readonly bloodPools: BloodPoolSpawner;
}

export interface HeronEvents {
  caught: number;
  called: SoundPosition;
  tookOff: SoundPosition;
  landed: SoundPosition;
  shot: SoundPosition;
  fellIn: SoundPosition;
}
