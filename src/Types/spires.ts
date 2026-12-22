import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';
import type { FloatingRockLook } from './floatingRocks';

export interface SpireSite {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly height: number;
  readonly yaw: number;
  readonly girth: number;
}

export interface SpiresConfig {
  readonly sites: readonly SpireSite[];
  readonly sink: number;
  readonly footShare: number;
  readonly friction: number;
  readonly visitGap: number;
  readonly footBand: number;
  readonly footCore: number; // share of that circle kept, the outer rubble stays walkable
  readonly navReach: number; // m added around the low footprint where pets can't walk
  readonly flightReach: number;
  readonly plants: SpirePlantsConfig;
  readonly surface: {
    readonly patchScale: number; // 1/m of the noise that breaks the ground paint into patches
    readonly toneScale: number;
    readonly cover: readonly [number, number];
    readonly up: readonly [number, number]; // normal y range over which a surface can take paint
  };
}

export interface SpirePlantsConfig {
  readonly flowers: number;
  readonly bushes: number;
  readonly upward: number;
  readonly flowerSpacing: number;
  readonly bushSpacing: number;
  readonly chestClear: number;
  readonly bushBelowTop: number; // m under the crown bushes stay, so the landing stays open
  readonly waterClear: number;
  readonly groundClear: number; // m over the terrain under it, so plants sit on the spire, not round its foot
  readonly flowerLift: number;
  readonly flowerScale: readonly [number, number];
  readonly bushScale: readonly [number, number];
  readonly tries: number;
  readonly seed: number;
}

export interface SpirePlantSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface SpireLedges {
  readonly corners: readonly number[]; // x, y, z of three corners per upward triangle
  readonly areas: readonly number[]; // running area total, for picking by area
  readonly total: number;
}

export interface SpireScatter {
  readonly count: number;
  readonly spacing: number;
  readonly ceiling: number;
  readonly clear: readonly { readonly x: number; readonly z: number }[];
  readonly taken: SpirePlantSpot[]; // plants placed so far on this spire
}

export interface SpirePlants {
  readonly x: number;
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
  readonly vertices: Float32Array;
  readonly indices: Uint32Array;
}

export interface SpiresSetup {
  readonly model: GLTF;
  readonly heightField: HeightField;
  readonly look: FloatingRockLook;
  readonly physics: Physics;
}

export interface SpiresEvents {
  visit: THREE.Vector3;
}
