import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type HeightField from '../Game/World/Terrain/HeightField';

export interface SpireSite {
  readonly id: string;
  readonly x: number; // m, world
  readonly z: number; // m, world
  readonly height: number; // m from the ground at x, z to the crown
  readonly yaw: number; // rad
}

export interface SpiresConfig {
  readonly sites: readonly SpireSite[];
  readonly sink: number; // m the foot goes under the lowest ground around it
  readonly footShare: number; // footprint radius as a share of the height, where the ground is sampled
  readonly friction: number;
  readonly bands: number; // solid convex slices the collider is cut into, bottom to top
  readonly bandOverlap: number; // share of a slice each one reaches into its neighbours, so no seams
  readonly visitGap: number; // m past the foot a debug visit lands
  readonly foliageLight: number; // 0 to 1, from the grass's dark paint to its light paint
  readonly footBand: number; // height share above the ground whose rock sets the pets' no-walk circle
  readonly footCore: number; // share of that circle kept, the outer rubble stays walkable
  readonly navReach: number; // m added around the low footprint where pets can't walk
  readonly flightReach: number; // m added around the footprint that birds are pushed round
}

export interface SpireNavGrid {
  readonly size: number;
  cellIndex(position: number): number;
  cellCentre(index: number): number;
}

export interface SpiresSetup {
  readonly model: GLTF; // 1 m tall, base at the origin
  readonly collider: GLTF;
  readonly foliage: GLTF; // leafy tufts on the ledges, same origin and scale as model
  readonly paintDark: THREE.IUniform; // the grass paint, shared so the tufts follow the seasons
  readonly paintLight: THREE.IUniform;
  readonly heightField: HeightField;
  readonly material: THREE.Material;
  readonly physics: Physics;
}

export interface SpiresEvents {
  visit: THREE.Vector3; // where Inyo lands, y is the surface
}
