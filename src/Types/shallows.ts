import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import type Physics from '../Game/Core/Physics/Physics';
import type { AssetId } from './assets';
import type { PlacementSet } from './placement';

type Rgb = readonly [number, number, number];

export interface WeedSeasonColors {
  readonly base: number;
  readonly tip: number;
}

export interface ShallowsConfig {
  readonly stoneModels: readonly AssetId[];
  readonly chunkSize: number;
  readonly chunkReach: number;
  readonly fadeEnd: number;
  readonly colliderMinRadius: number;
  readonly fadeStart: number;
  readonly stones: {
    readonly color: number;
    readonly tintLow: Rgb;
    readonly tintHigh: Rgb;
  };
  readonly weeds: {
    readonly tintLow: Rgb;
    readonly tintHigh: Rgb;
    readonly gradientPower: number;
    readonly swayAmount: number;
    readonly swaySpeed: number;
    readonly season: Readonly<
      Record<'spring' | 'rain' | 'autumn' | 'winter', WeedSeasonColors>
    >;
  };
}

export interface ShallowsSetup {
  readonly stoneModels: readonly GLTF[];
  readonly rockTexture: THREE.Texture;
  readonly weedsModel: GLTF;
  readonly stonePlacement: PlacementSet; // per rock model: 16 matrix elements, then 1 when the stone breaks the surface
  readonly weedPlacement: PlacementSet; // per weed variant: 16 matrix elements
  readonly waterTime: THREE.IUniform<number>;
  readonly physics: Physics;
}

export interface ChunkGrid {
  readonly size: number; // m per chunk
  readonly perSide: number; // chunks per side
  readonly half: number; // m, half the world side
  readonly reach: number; // chunks loaded on each side of the centre one
}
