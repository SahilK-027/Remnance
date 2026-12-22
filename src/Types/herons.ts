import type * as THREE from 'three';
import type { HERON_STATE } from '../Config/herons';
import type Regions from '../Game/Sim/Regions/Regions';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { AnimalStreamingConfig, FearRadius } from './animals';
import type { SoundPosition } from './audio';
import type { BloodPoolSpawner } from './blood';
import type { PlacementSet } from './placement';
import type { StateClock } from './stateMachine';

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
  readonly x: number; // m, a shore spot by inland water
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
  readonly bodyBone: THREE.Object3D | null; // arrows ride it once the bird is shot
  readonly clock: StateClock<HeronState>;
  current: HeronClipName;
  x: number;
  y: number;
  z: number;
  yaw: number; // rad, 0 faces +Z
  bank: number; // rad of roll in flight
  pitch: number; // rad
  speed: number; // m/s along the yaw
  targetX: number; // m, where it walks or flies to
  targetZ: number;
  timer: number; // s left in the current state
  delay: number; // s before it takes off with its flock
  offsetX: number; // m from the flock centre when it lands
  offsetZ: number;
  startX: number; // m, where a landing began
  startY: number;
  startZ: number;
  animationTime: number; // s saved up for the mixer
  wantsDrink: boolean; // drinks when its walk ends
  fall: number; // m/s downward while it falls shot
  bled: boolean; // its blood pool has been spawned
  react: number; // s before it notices Inyo, below 0 when not counting
  readonly wariness: number; // × the alert radius for this bird
  solo: boolean; // on a short hop of its own
  haste: number; // × takeoff speed on this flight, 1 when calm
  veer: number; // rad off its course while it leaves the ground
  cruiseHeight: number; // m above the ground on this flight
  cruiseSpeed: number; // m/s on this flight
  glide: number; // m out where this flight starts down
}

export interface HeronFlock {
  readonly index: number;
  readonly members: Heron[];
  site: number; // index into the sites the flock stands at or flies to
  isActive: boolean;
  alert: number; // s the flock stays alert after Inyo backs off
  quiet: number; // s before one of them may croak again
  stay: number; // s before it flies to another site on its own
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
  readonly arrowSeatDepth: number;
  readonly gravity: number;
  readonly floatDepth: number;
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
  readonly weight: number; // relative chance a bird is born this colour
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
  readonly cooldowns: Readonly<Record<string, number>>; // saved respawn times
  readonly bloodPools: BloodPoolSpawner;
}

export interface HeronEvents {
  caught: number; // heron index
  called: SoundPosition; // an idle croak, or the alarm when it spots the player
  tookOff: SoundPosition;
  landed: SoundPosition;
  shot: SoundPosition;
}
