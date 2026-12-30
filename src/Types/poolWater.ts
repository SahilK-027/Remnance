import type * as THREE from 'three';
import type { ShrineHallName } from './shrines';
import type { FoamRing, SplashLook } from './waterFoam';

export type PoolPart = {
  readonly x: number;
  readonly z: number;
} & (
  | { readonly halfX: number; readonly halfZ: number }
  | { readonly radius: number }
);

export interface PoolShape {
  readonly outline: PoolPart;
  readonly solids: readonly PoolPart[]; // what stands in the water, from the same origin as the outline
  readonly texel: number; // m per texel of the bed map
}

export interface OutdoorPool extends PoolShape {
  readonly level: number;
  readonly brim: number; // radius of the drawn water, its edge ends inside the stone rim
  readonly nearWithin: number;
}

export interface PoolWaterConfig {
  readonly slope: number;
  readonly rings: {
    readonly bend: number;
    readonly noiseScale: number;
    readonly breakup: readonly [number, number];
    readonly corner: number;
    readonly hallReach: number;
  };
  readonly steps: { readonly base: number; readonly perDepth: number };
  readonly wakeFrom: number;
  readonly paw: {
    readonly size: number;
    readonly splash: SplashLook;
    readonly ring: Omit<FoamRing, 'x' | 'z' | 'yaw'>;
  };
  readonly depthColumn: number;
  readonly ruins: OutdoorPool;
  readonly halls: Readonly<Partial<Record<ShrineHallName, PoolShape>>>;
  readonly surface: {
    readonly segments: readonly [number, number];
    readonly waveHeight: number;
    readonly deepAt: number;
    readonly mirrorFade: number;
    readonly ice: readonly [number, number, number, number];
  };
  readonly hallLight: number;
}

export interface PoolBed {
  readonly texture: THREE.DataTexture; // height of the bed from the surface, 0 at every wall and lower further out
  readonly x: number;
  readonly z: number;
  readonly size: number; // m per side
  readonly texels: number; // per side
}

export interface PoolWaterSetup {
  readonly noise: THREE.Texture;
  readonly web: THREE.Texture;
}
