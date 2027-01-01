import type * as THREE from 'three';
import type BurnableThing from '../Game/World/Fire/BurnableThing';
import type { Huntable } from './archery';
import type { VillageId } from './villages';
import type { WindState } from './wind';

export type FlameKind =
  | 'ember'
  | 'glow'
  | 'fringe'
  | 'heart'
  | 'scrap'
  | 'smoke';

export interface FlameKindConfig {
  readonly id: number;
  readonly max: number;
}

export interface FireSoundConfig {
  readonly within: number;
  readonly volume: number;
  readonly pitch: number;
  readonly fade: number;
}

export interface BodyFlameConfig {
  readonly bone: string;
  readonly size: number;
  readonly offset: readonly [number, number]; // to the side and behind Inyo, so the face stays clear
}

export type BurningKind =
  | 'rabbit'
  | 'deer'
  | 'heron'
  | 'duck'
  | 'crab'
  | 'turtle'
  | 'wolf'
  | 'bat'
  | 'bee';

export interface BurnLook {
  readonly flames: number;
  readonly size: number;
  readonly spread: number; // along the body, from the first flame to the last
  readonly ahead: number; // how far the middle flame sits before the body's centre
  readonly rise: number; // from the body's centre up to its back
}

export interface BurnSpot {
  readonly centre: THREE.Vector3;
  yaw: number;
  scale: number;
  isAlive: boolean;
}

export interface Burnable extends Huntable {
  readonly burnLook: BurnLook;
  burnIndex?(huntIndex: number): number; // only where an arrow's index is not the animal's own, below 0 for none
  forEachLive(visit: (index: number, feet: THREE.Vector3Like) => void): void;
  burnSpot(index: number, out: BurnSpot): boolean; // false once the body is gone
  panic(index: number): void;
  scorch(index: number): void;
}

export interface BurningAnimal {
  readonly animal: Burnable;
  readonly index: number;
  readonly seed: number;
  age: number;
  timeLeft: number;
  sinceDamage: number;
  heat: number;
}

export interface PlantFireConfig {
  readonly maxBurning: number;
  readonly climbTime: number; // the flames reach the top in this
  readonly burnTime: number;
  readonly charTime: number; // how long it stays burnt
  readonly regrowTime: number;
  readonly trunkFlames: number;
  readonly trunkFlameSize: number; // about as wide as a trunk
  readonly crownFlames: number;
  readonly flameSize: readonly [number, number];
  readonly smokeSize: number;
}

export type ThingKind =
  | 'banner'
  | 'barrel'
  | 'bed'
  | 'bench'
  | 'boat'
  | 'cart'
  | 'counter'
  | 'crate'
  | 'curtain'
  | 'fence'
  | 'hammock'
  | 'herbs'
  | 'leaves'
  | 'log'
  | 'logs'
  | 'net'
  | 'paddle'
  | 'planks'
  | 'pots'
  | 'rack'
  | 'rug'
  | 'sack'
  | 'sail'
  | 'shelf'
  | 'signpost'
  | 'stool'
  | 'table';

export type ThingStuff = 'dry' | 'cloth' | 'wood' | 'timber';

export interface ThingFireLook {
  readonly burnTime: number;
  readonly flames: number; // most on one thing
  readonly spacing: number; // between two flames
  readonly flameSize: readonly [number, number];
  readonly smokeSize: number;
}

export interface ThingFireConfig {
  readonly stuffs: Readonly<Record<ThingStuff, ThingFireLook>>;
  readonly kinds: Readonly<Record<ThingKind, ThingStuff>>;
  readonly arrowReach: number;
  readonly grassReach: number;
  readonly reach: number; // from one thing to the next
  readonly links: number; // things the fire can pass on to in a row
  readonly spreadAfter: number;
  readonly maxBurning: number; // past this the fire stops passing on, arrows still light things
  readonly runTime: number; // for the flames to run 1 m along a thing
  readonly char: readonly [number, number, number];
}

export interface ScorchConfig {
  readonly slots: number; // the oldest mark goes when all are used
  readonly radius: number;
  readonly burnTime: number;
  readonly flameSize: number;
  readonly smokeSize: number;
}

export interface FireConfig {
  readonly things: ThingFireConfig;
  readonly scorch: ScorchConfig;
  readonly flames: {
    readonly kinds: Readonly<Record<FlameKind, FlameKindConfig>>; // drawn in this order
    readonly pale: number;
    readonly core: number;
    readonly body: number;
    readonly rim: number;
    readonly glow: number;
    readonly smoke: number;
    readonly nightSmoke: number; // share of its daytime brightness
    readonly nightGlow: number;
    readonly smokeTime: number; // how long a puff takes to rise and thin out
    readonly smokeRise: number;
    readonly smokeDrift: number; // how far a puff is carried per m of flame lean
    readonly lean: number; // how far the tips move per m/s of wind
  };
  readonly ground: {
    readonly reach: number; // how far fire runs from where the arrow lands
    readonly wetReach: number;
    readonly windShare: number;
    readonly patchSize: number;
    readonly smokeSize: number;
    readonly spreadAfter: readonly [number, number];
    readonly life: readonly [number, number];
    readonly doubled: number;
    readonly maxBurning: number;
    readonly charTime: number;
    readonly regrowTime: number;
    readonly heightReach: number; // height above the ground at which a burst still lights it
    readonly aboveWater: number;
    readonly wetFrom: number; // rain or snowfall share that stops the spread
    readonly wetRate: number;
    readonly flameSize: readonly [number, number];
  };
  readonly trees: PlantFireConfig & {
    readonly catchReach: number; // distance from a trunk that lights the tree
  };
  readonly bushes: PlantFireConfig & {
    readonly catchReach: number; // distance past its leaves that lights a bush
  };
  readonly player: {
    readonly heat: number; // ground heat that sets Inyo alight
    readonly lift: number; // height above the ground the fire still reaches
    readonly catchTime: number; // time in the fire before Inyo is alight
    readonly lasting: number; // how long Inyo burns on after leaving it
    readonly damage: number; // hearts
    readonly every: number; // between two losses
    readonly rise: number;
    readonly fall: number;
    readonly flameHeat: number; // above 1 turns the heart pale
    readonly bones: readonly BodyFlameConfig[];
  };
  readonly animals: {
    readonly maxBurning: number;
    readonly lasting: number;
    readonly afterDeath: number; // how long the flames stay on a body
    readonly every: number; // between two hits from the flames
    readonly wolfDamage: number;
    readonly looks: Readonly<Record<BurningKind, BurnLook>>;
  };
  readonly sound: FireSoundConfig;
}

export interface BurnUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uBurnMap: THREE.IUniform<THREE.DataTexture>;
  readonly uBurn: THREE.IUniform<THREE.Vector4>;
}

export type CrownShape = 'round' | 'cone' | 'tuft' | 'bush';

export interface PlantSpot {
  readonly crown: CrownShape;
  readonly x: number;
  readonly z: number;
  readonly leanX: number; // its crown stands this far off its foot
  readonly leanZ: number;
  readonly ground: number;
  readonly height: number;
  readonly radius: number;
  readonly carry: PlantCarry | null; // null for a bush, which has no trunk
}

export type PlantCarry = (point: THREE.Vector3) => THREE.Vector3; // from a place on the plant standing upright, measured from its foot, to where the bent and swaying plant has it in the world

export interface BurningPlant {
  readonly spot: PlantSpot;
  readonly seed: number;
  age: number;
}

export interface FireGround {
  height(x: number, z: number): number;
  canBurn(x: number, z: number): boolean;
}

export type PlantSearch = (
  x: number,
  z: number,
  reach: number,
  visit: (plant: PlantSpot) => void,
) => void;

export interface PlantStamp {
  readonly spot: PlantSpot;
  readonly heat: number;
  readonly burnt: number;
}

export interface WildFireSetup {
  readonly noise: THREE.Texture;
  readonly ground: FireGround;
  readonly forEachTree: PlantSearch;
  readonly forEachBush: PlantSearch;
  readonly things: () => readonly BurnableThing[];
  readonly isWalled: (from: THREE.Vector3, to: THREE.Vector3) => boolean;
  readonly isBuilding: (point: THREE.Vector3, normal: THREE.Vector3) => boolean;
}

export interface FireDanger {
  distance: number; // to the nearest flame, Infinity with none in reach
  awayX: number; // sums over the flames in reach, the nearest count most
  awayZ: number;
}

export interface ScorchUniforms {
  readonly [name: string]: THREE.IUniform;
  readonly uScorches: THREE.IUniform<THREE.Vector4[]>; // x, y, z, radius
  readonly uScorchCount: THREE.IUniform<number>;
}

export interface ThingPart {
  readonly mesh: THREE.Mesh;
  readonly vertices: readonly number[];
  readonly faces: readonly number[]; // three vertices each
}

export interface ThingInfo {
  readonly village: VillageId;
  readonly id: number;
  readonly kind: ThingKind;
  readonly isRoofed: boolean;
}

export interface ThingFlame {
  readonly point: THREE.Vector3;
  readonly seed: number;
  readonly delay: number;
}

export interface BurningThingsEvents {
  burnt: ThingInfo;
}

export type FlameVisit = (x: number, y: number, z: number) => void;

export interface FireAir {
  readonly wind: WindState;
  readonly wetness: number;
  readonly isSnowy: boolean; // snow lies on the ground
  readonly daylight: number;
}
