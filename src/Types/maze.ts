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
  readonly cells: number; // per side
  readonly east: readonly boolean[]; // wall between (column, row) and (column + 1, row), at column * cells + row
  readonly north: readonly boolean[]; // wall between (column, row) and (column, row + 1), at column * cells + row
  readonly pools: readonly MazeCell[]; // dead ends that hold poison
  readonly lamps: readonly MazeLamp[]; // landmark lanterns, each against one wall of its cell
}

export interface MazeConfig {
  readonly marker: string; // hall empty on the maze centre, at floor level
  readonly heartMarker: string; // hall empty on the heart plate
  readonly heartReach: number; // m from the heart plate centre where the terminal there answers
  readonly terminal: {
    readonly prompt: string; // what pressing the heart terminal does
    readonly colors: { readonly ready: number; readonly solved: number }; // screen tint before and after the heart is reached
  };
  readonly cells: number; // per side, as the hall's maze empty says
  readonly cell: number; // m, wall centre to wall centre
  readonly wallThickness: number; // m, wall body depth, as the hall's maze empty says; walls stop half of it short of each node
  readonly wallHeight: number; // m, collider height
  readonly wallFoot: number; // m, depth of the wall's base course, the widest part a body reaches
  readonly outerLoops: number; // extra openings in the outer band, so it is not a pure tree
  readonly lamps: number; // landmark lanterns per maze, outside the heart and the pools
  readonly route: readonly [number, number]; // cells the shortest way from any gate to the heart must take, so no gate gives it away
  readonly choices: number; // junctions with a side branch that way must pass at least
  readonly deadEnd: number; // cells a dead-end branch in the outer band runs at least; shorter ones are joined on into a loop, so no dead end shows from its junction
  readonly rolls: number; // layouts tried for one inside the route and choices, else the closest is kept
  readonly deadEndPools: number; // outer band dead ends that hold poison, besides the decoy arc's end
  readonly lightmapScale: number; // irradiance the brightest piece lightmap texel stands for, printed by the bake
  readonly sink: {
    readonly time: number; // s for the walls to settle into the floor once solved
    readonly depth: number; // m they drop, the coping left a finger above the floor
  };
  readonly heartColumn: {
    readonly height: number; // m, tall enough to stand well over the walls
    readonly radius: number; // m at the top
    readonly color: number;
  };
  readonly lamp: {
    readonly clear: number; // m from the wall face to the lantern centre
    readonly radius: number; // m, collider round the lantern foot
    readonly height: number; // m, lantern top
    readonly flame: number; // m, flame core height above the floor
    readonly color: readonly [number, number, number]; // linear, above 1 so it glows past white
    readonly halo: number; // m, glow sprite size round the flame
    readonly haloOpacity: number;
    readonly pool: number; // m, side of the light pool on the floor
    readonly poolOpacity: number;
  };
  readonly pool: {
    readonly size: number; // m, side of the square that hurts
    readonly splat: number; // m, side of the plane the puddle and its specks are drawn on
    readonly lift: number; // m above the floor, clear of it
  };
}

export interface MazeLook {
  readonly pieces: GLTF; // maze_wall, maze_node and maze_lamp baked together, plus the unbaked maze_lamp_core
  readonly lightmap: THREE.Texture; // the pieces' own bake
  readonly screens: {
    readonly ready: THREE.Texture;
    readonly solved: THREE.Texture;
  }; // entry terminal text before and after the heart is reached
}
