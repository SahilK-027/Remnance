import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { FloatingRockLook } from './floatingRocks';

export interface SpireSite {
  readonly id: string;
  readonly x: number; // m, world
  readonly z: number; // m, world
  readonly height: number; // m from the ground at x, z to the crown
  readonly yaw: number; // rad
  readonly girth: number; // width against the model's own, 1 keeps it
}

export interface SpiresConfig {
  readonly sites: readonly SpireSite[];
  readonly sink: number; // m the foot goes under the lowest ground around it
  readonly footShare: number; // footprint radius as a share of the height, where the ground is sampled
  readonly friction: number;
  readonly visitGap: number; // m past the foot a debug visit lands
  readonly footBand: number; // height share above the ground whose rock sets the pets' no-walk circle
  readonly footCore: number; // share of that circle kept, the outer rubble stays walkable
  readonly navReach: number; // m added around the low footprint where pets can't walk
  readonly flightReach: number; // m added around the footprint that birds are pushed round
  readonly plants: SpirePlantsConfig;
  readonly surface: {
    readonly patchScale: number; // 1/m of the noise that breaks the ground paint into patches
    readonly toneScale: number; // 1/m of the noise that shades the rock and paint
    readonly cover: readonly [number, number]; // noise range over which a patch fades from rock to paint
    readonly up: readonly [number, number]; // normal y range over which a surface can take paint
  };
}

export interface SpirePlantsConfig {
  readonly flowers: number; // per spire
  readonly bushes: number; // per spire
  readonly upward: number; // least normal y of rock a plant may stand on
  readonly flowerSpacing: number; // m between plants of one kind
  readonly bushSpacing: number; // m
  readonly chestClear: number; // m round a perched chest kept bare
  readonly bushBelowTop: number; // m under the crown bushes stay, so the landing stays open
  readonly waterClear: number; // m over the water level a plant needs
  readonly groundClear: number; // m over the terrain under it, so plants sit on the spire, not round its foot
  readonly flowerLift: number; // m from the ground to a flower's drawn centre, as the baked flowers
  readonly flowerScale: readonly [number, number];
  readonly bushScale: readonly [number, number];
  readonly tries: number; // samples per plant before giving up on it
  readonly seed: number;
}

export interface SpirePlantSpot {
  readonly x: number;
  readonly y: number; // m, the rock under it
  readonly z: number;
}

export interface SpireLedges {
  readonly corners: readonly number[]; // x, y, z of three corners per upward triangle
  readonly areas: readonly number[]; // running area total, for picking by area
  readonly total: number; // m²
}

export interface SpireScatter {
  readonly count: number;
  readonly spacing: number; // m
  readonly ceiling: number; // m, highest a plant may stand
  readonly clear: readonly { readonly x: number; readonly z: number }[]; // chest spots kept bare
  readonly taken: SpirePlantSpot[]; // plants placed so far on this spire
}

export interface SpirePlants {
  readonly x: number; // m, the spire's site, the plants' cluster centre
  readonly z: number;
  readonly flowers: readonly SpirePlantSpot[];
  readonly bushes: readonly SpirePlantSpot[];
}

export interface SpireNavGrid {
  readonly size: number;
  cellIndex(position: number): number;
  cellCentre(index: number): number;
}

export interface SpireShell {
  readonly vertices: Float32Array; // world space
  readonly indices: Uint32Array;
}

export interface SpiresSetup {
  readonly model: GLTF; // 1 m tall, base at the origin
  readonly heightField: HeightField;
  readonly look: FloatingRockLook; // the terrain's own uniforms, as the floating rocks use
  readonly physics: Physics;
}

export interface SpiresEvents {
  visit: THREE.Vector3; // where Inyo lands, y is the surface
}
