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

export interface MazeWave {
  readonly spread: number;
  readonly time: number;
}

export interface MazeMotion {
  readonly reach: number;
  readonly depth: number;
  readonly signal: number;
  readonly sink: MazeWave;
  readonly swapAfter: number;
  readonly trace: { readonly spread: number; readonly lead: number };
  readonly rise: MazeWave;
  readonly rest: number;
  readonly map: number;
  readonly openAfter: number;
  readonly open: number;
  readonly walkAt: number;
  readonly close: number;
  readonly solvedPace: number;
}

export interface MazeUniforms {
  readonly uTime: THREE.IUniform<number>;
  readonly uSinkClock: THREE.IUniform<number>; // below 0 while still
  readonly uRiseClock: THREE.IUniform<number>;
  readonly uRising: THREE.IUniform<number>; // 1 when the dust belongs to rising walls
  readonly uMode: THREE.IUniform<number>; // 0 the walls sink, 1 they rise or stand
  readonly uFinish: THREE.IUniform<number>; // 1 once solved, the wall tops stay as a pattern in the floor
  readonly uSignal: THREE.IUniform<number>; // 0 at the terminal, 1 at the gate, 2 gone
  readonly uKnock: THREE.IUniform<number>; // time since the signal reached the barrier
  readonly uShown: THREE.IUniform<number>;
  readonly uBreak: THREE.IUniform<number>;
  readonly uColor: THREE.IUniform<THREE.Color>;
  readonly uHot: THREE.IUniform<THREE.Color>;
  readonly uDust: THREE.IUniform<THREE.Color>;
}

export type MazeWallMove = 'rebuild' | 'rise' | 'solved'; // rebuild sinks the old walls and raises the new ones

export interface MazeSequenceEvents {
  wallsMoved: MazeWallMove; // as they start
  swapped: undefined; // the old walls are gone, the new ones may be placed
  mapShown: undefined;
  mapClosed: undefined;
  opened: undefined;
  sunk: undefined; // solved, only the wall tops are left
}

export type MazePhase = 'ready' | 'changing' | 'open' | 'solved';

export interface MazeSegment {
  readonly column: number; // grid node units, a wall's middle
  readonly row: number;
  readonly isEast: boolean;
  near: number; // its place in the wave, 0 at the maze centre and 1 at the rim
}

export interface MazeNode {
  readonly column: number;
  readonly row: number;
  readonly x: number[]; // ways the walls leave the node, 1 or -1 along the hall axis
  readonly z: number[];
  readonly walls: number[]; // segment indices
  isRim: boolean; // on the hall's own wall
  isPier: boolean;
  near: number;
}

export interface MazePlan {
  readonly segments: readonly MazeSegment[];
  readonly nodes: ReadonlyMap<string, MazeNode>;
}

export type StonePoint = readonly [number, number, number];

export interface StoneFace {
  readonly corners: readonly [StonePoint, StonePoint, StonePoint, StonePoint]; // in order round the face
  readonly normal: StonePoint;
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
  readonly start: {
    readonly x: number;
    readonly z: number;
    readonly faces: string;
    readonly reach: number;
    readonly prompt: { readonly first: string; readonly again: string };
    readonly ring: {
      readonly radius: number;
      readonly lift: number;
      readonly color: number;
    };
  };
  readonly look: number;
  readonly gate: {
    readonly reach: number;
    readonly margin: number;
    readonly leave: number;
    readonly mapGap: number;
    readonly thickness: number;
  };
  readonly cells: number;
  readonly cell: number;
  readonly wallThickness: number;
  readonly wallHeight: number;
  readonly wallFoot: number;
  readonly outerLoops: number;
  readonly lamps: number;
  readonly route: readonly [number, number];
  readonly choices: number;
  readonly deadEnd: number;
  readonly rolls: number;
  readonly deadEndPools: number;
  readonly lightmapScale: number;
  readonly motion: MazeMotion;
  readonly tops: { readonly wall: number; readonly pier: number };
  readonly light: {
    readonly color: number;
    readonly hot: number;
    readonly dust: number;
  };
  readonly floorLift: number;
  readonly signal: {
    readonly width: number;
    readonly lift: number;
    readonly from: number;
    readonly bend: number;
    readonly foot: { readonly depth: number; readonly lift: number };
  };
  readonly barrier: { readonly height: number; readonly lift: number };
  readonly dust: { readonly puffs: number; readonly sparks: number };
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
    readonly color: readonly [number, number, number];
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
