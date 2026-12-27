import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';

export interface MazeCell {
  readonly column: number; // along hall +x
  readonly row: number; // along hall -z, from the entrance toward the reward
}

export interface MazeLamp {
  readonly cell: MazeCell;
  readonly column: number; // -1, 0 or 1: toward the wall the lamp stands against
  readonly row: number; // -1, 0 or 1
}

export interface MazeLayout {
  readonly cells: number;
  readonly east: readonly boolean[]; // wall between (column, row) and (column + 1, row), at column * cells + row
  readonly north: readonly boolean[]; // wall between (column, row) and (column, row + 1), at column * cells + row
  readonly pools: readonly MazeCell[]; // dead ends that hold poison
  readonly lamps: readonly MazeLamp[];
}

export interface MazeConfig {
  readonly marker: string;
  readonly heartMarker: string;
  readonly heartReach: number;
  readonly terminal: {
    readonly prompt: string;
    readonly ring: {
      readonly radius: number;
      readonly lift: number;
      readonly color: number;
    };
    readonly colors: { readonly ready: number; readonly solved: number };
  };
  readonly cells: number; // per side, as the hall's maze empty says
  readonly cell: number;
  readonly wallThickness: number; // m, wall body depth, as the hall's maze empty says; walls stop half of it short of each node
  readonly wallHeight: number;
  readonly wallFoot: number;
  readonly outerLoops: number; // extra openings in the outer band, so it is not a pure tree
  readonly lamps: number;
  readonly route: readonly [number, number];
  readonly choices: number;
  readonly deadEnd: number;
  readonly rolls: number;
  readonly deadEndPools: number;
  readonly lightmapScale: number; // irradiance the brightest piece lightmap texel stands for, printed by the bake
  readonly sink: {
    readonly time: number;
    readonly depth: number;
  };
  readonly heartColumn: {
    readonly height: number;
    readonly radius: number;
    readonly color: number;
  };
  readonly lamp: {
    readonly clear: number;
    readonly radius: number;
    readonly height: number;
    readonly flame: number;
    readonly color: readonly [number, number, number]; // linear, above 1 so it glows past white
    readonly halo: number;
    readonly haloOpacity: number;
    readonly pool: number;
    readonly poolOpacity: number;
  };
  readonly pool: {
    readonly size: number;
    readonly splat: number;
    readonly lift: number;
  };
}

export interface MazeLook {
  readonly pieces: GLTF;
  readonly lightmap: THREE.Texture;
  readonly screens: {
    readonly ready: THREE.Texture;
    readonly solved: THREE.Texture;
  };
}
