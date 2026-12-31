import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type VillageFloors from '../Game/World/Villages/VillageFloors';
import type { AssetId } from './assets';
import type { FootSurface } from './audio';
import type { SunTiming } from './dayNight';
import type { ScorchUniforms } from './fire';
import type { Season } from './seasons';

export type VillageId = 'river' | 'ruins' | 'beach';

export type Walker = 'wild' | 'pet' | 'mount';

export type VillageHouse = {
  readonly x: number;
  readonly z: number;
  readonly door: readonly [number, number]; // x and z just outside it, from the village
} & (
  | { readonly halfX: number; readonly halfZ: number }
  | { readonly radius: number }
);

export interface VillageSite {
  readonly id: VillageId;
  readonly name: string;
  readonly kind: string; // under its name on the title
  readonly region: number;
  readonly x: number;
  readonly z: number;
  readonly middle: number; // from x to the middle of its floor map
  readonly model: AssetId;
  readonly visit: readonly [number, number]; // debug, from x and z
  readonly houses: readonly VillageHouse[]; // from x and z, no pet goes into them
}

export interface VillageTextureConfig {
  readonly texture: AssetId;
  readonly isCutOut?: boolean;
}

export interface VillageArch {
  readonly x: number;
  readonly z: number;
  readonly yaw: number; // of the bridge over it
  readonly halfWidth: number; // along the bridge
  readonly reach: number; // across the bridge
}

export interface VillageGreenConfig {
  readonly tint: readonly [number, number, number];
  readonly gold: number;
  readonly frost: number;
}

type Rgb = readonly [number, number, number];
interface Range {
  readonly from: number;
  readonly to: number;
}

export interface CrystalRibbon extends Range {
  readonly turns: number;
  readonly start: number;
  readonly width: number;
  readonly spin: number;
}

export interface VillageCrystalConfig {
  readonly prism: readonly Rgb[]; // its colours in order, the last blends back into the first
  readonly gem: {
    readonly size: number; // share of the size in the model, rings included
    readonly spin: number;
    readonly spread: Rgb; // colour turns per metre along each axis
    readonly facet: number;
    readonly sheen: number;
    readonly flow: number; // colour turns per second, upwards
    readonly edge: readonly [number, number]; // how grey the painted colour is where a pale edge starts and ends
    readonly rim: Rgb;
    readonly streaks: {
      readonly slant: Rgb; // streaks per metre along each axis
      readonly share: number; // of the bands that are lit
      readonly gold: Rgb;
      readonly strength: number;
    };
  };
  readonly ribbons: readonly CrystalRibbon[]; // from and to are heights from its middle
  readonly ribbon: {
    readonly radius: number;
    readonly color: Rgb;
    readonly rainbow: number;
    readonly opacity: number;
    readonly rise: number;
  };
  readonly specks: {
    readonly count: number;
    readonly radius: readonly [number, number];
    readonly height: number;
    readonly size: readonly [number, number];
    readonly color: Rgb;
    readonly rainbow: number;
    readonly spin: number;
    readonly rise: number;
    readonly glint: {
      readonly reach: number; // of the speck's size
      readonly waist: number; // of its reach, how thick the star is between its points
      readonly rate: readonly [number, number]; // radians per second, one flash per turn
      readonly sharpness: number; // higher is a shorter flash
      readonly glow: number; // brightness added at its peak
    };
  };
  readonly halo: {
    readonly outline: {
      readonly halfWidth: number;
      readonly top: number;
      readonly bottom: number;
      readonly belt: number; // height of the widest part
    }; // a little inside the crystal, so no gap shows
    readonly reach: number; // from the outline to where the glow ends
    readonly strength: number;
    readonly breath: number; // share of its strength that comes and goes
    readonly rate: number;
  };
  readonly stone: {
    readonly materials: readonly string[];
    readonly color: Rgb;
    readonly rainbow: number;
    readonly reach: number;
    readonly strength: number;
  };
}

export interface BrokenMillConfig {
  readonly wind: { readonly light: number; readonly strong: number }; // wind speed, 0 to 10
  readonly rock: {
    readonly angle: number;
    readonly rate: number;
    readonly fullAt: number; // wind speed
  };
  readonly push: Range & {
    readonly speed: number;
    readonly jerkRate: number;
    readonly least: number; // share of its speed kept when the gust dies
  };
  readonly hold: Range; // time jammed
  readonly rest: Range; // time between two pushes
  readonly shudder: { readonly angle: number; readonly rate: number };
  readonly shiver: { readonly angle: number; readonly rate: number };
  readonly spring: { readonly stiffness: number; readonly damping: number };
  readonly creak: { readonly push: number; readonly slip: number }; // volume
}

export interface MillCreak {
  readonly point: THREE.Vector3;
  readonly volume: number;
}

export interface BrokenMillEvents {
  creaked: MillCreak;
}

export interface VillagesConfig {
  readonly sites: readonly VillageSite[];
  readonly textures: Readonly<Record<string, VillageTextureConfig>>;
  readonly green: Readonly<Record<Season, VillageGreenConfig>>;
  readonly greenStain: number;
  readonly crystal: VillageCrystalConfig;
  readonly mill: BrokenMillConfig;
  readonly floors: { readonly cells: number; readonly cell: number };
  readonly shownWithin: number;
  readonly insideWithin: number;
  readonly alphaTest: number;
  readonly wheelTurn: number;
  readonly arch: VillageArch;
  readonly title: { readonly within: number; readonly leaveAt: number };
}

export interface VillageFloorUniforms {
  readonly uFloorMap: THREE.IUniform<THREE.Texture>;
  readonly uFloorArea: THREE.IUniform<THREE.Vector4>;
  readonly [name: string]: THREE.IUniform;
}

export interface VillageModels {
  readonly models: Readonly<Record<VillageId, GLTF>>;
  readonly textures: Readonly<Record<string, THREE.Texture>>;
  readonly burnt: BurntThings;
}

export interface VillagesSetup {
  readonly floors: VillageFloors;
  readonly heightField: HeightField;
  readonly physics: Physics;
  readonly timing: SunTiming;
  readonly scorch: ScorchUniforms;
  readonly ground: THREE.Material; // the terrain's own paint, for sand blown against the walls
}

export interface VillagesEvents {
  visit: THREE.Vector3;
  creaked: MillCreak;
  mended: undefined;
}

export interface VillageTitlesEvents {
  arrived: { readonly village: VillageSite; readonly isFirst: boolean };
}

export interface VillageSave {
  readonly seen: readonly VillageId[];
  readonly burnt: BurntThings;
}

export type BurntThings = Readonly<Record<VillageId, readonly number[]>>; // numbers from the village models

export type VillageSurface = Extract<
  FootSurface,
  'wood' | 'rock' | 'grass' | 'sand'
>;
