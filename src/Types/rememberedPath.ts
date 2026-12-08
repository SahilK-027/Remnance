import type * as THREE from 'three';
import type { ShrineShaft } from './shrines';

export interface PathCell {
  readonly col: number;
  readonly row: number;
}

export type TileState =
  | 'idle'
  | 'hint'
  | 'safe'
  | 'current'
  | 'fail'
  | 'solved';

export type TerminalMode =
  | 'ready'
  | 'showing'
  | 'walking'
  | 'failed'
  | 'solved';

export interface TileGridEvents {
  step: PathCell;
  fail: PathCell;
  reset: undefined;
  solve: undefined;
}

export type RevealPhase = 'trail' | 'hold' | 'fade';

export interface RememberedPathEvents {
  reveal: undefined;
  hide: undefined;
  begin: undefined;
  step: PathCell;
  progress: { readonly row: number; readonly rows: number };
  wrong: { readonly steps: number; readonly triesLeft: number };
  reset: undefined;
  abort: undefined;
  regenerate: undefined;
  early: undefined; // a step while the path is still on show
  casual: undefined; // a step off the start tile before the attempt is armed
}

export interface FloorMapping {
  readonly lightOrigin: THREE.Vector2; // baked light uv at hall-local x 0, z 0
  readonly lightScale: THREE.Vector2; // per m
}

export interface TrialTileLook {
  readonly geometry: THREE.BufferGeometry; // one bevelled tile, uv spans its top face
  readonly marble: THREE.Texture; // tileable, each tile samples its own patch
  readonly normal: THREE.Texture; // carved rune grooves
  readonly surface: THREE.Texture; // r ambient occlusion, g roughness, b rune mask the glow lights
  readonly lamp: THREE.BufferGeometry; // frame lamp, a pair at each row's ends
}

export interface TileGridSetup {
  readonly parent: THREE.Object3D; // hall group, the grid lives in its local space
  readonly centre: THREE.Vector3; // hall-local
  readonly floor: THREE.MeshStandardMaterial; // the hall marble the tiles are cut from
  readonly mapping: FloorMapping;
  readonly look: TrialTileLook;
  readonly shafts: readonly ShrineShaft[]; // the beams whose landing spots light the tiles
}

export interface RememberedPathConfig {
  readonly grid: {
    readonly cols: number;
    readonly rows: number;
    readonly tile: number; // m edge of a tile
    readonly gap: number; // m seam between tiles, not steppable
    readonly height: number; // m slab thickness
    readonly maxStepHeight: number; // feet above this over the floor don't step (jumping)
    readonly failLock: number; // s steps are ignored after a wrong tile
    readonly glowRate: number; // 1/s the glow eases toward its state colour
    readonly pulseDecay: number; // 1/s
    readonly failWave: number; // s the red shockwave runs
    readonly solveWave: number; // s the gold sweep runs
    readonly marbleSpan: number; // marble texture uv across one tile
    readonly shaftLight: { readonly color: number; readonly strength: number }; // beam spots the bay lightmap lacks
    readonly reflection: number; // hall reflection strength, low so far tiles keep their colour at grazing angles
    readonly flow: number;
    readonly pulse: number;
    readonly solve: number;
    readonly states: Readonly<
      Record<TileState, { readonly color: number; readonly intensity: number }>
    >;
  };
  readonly path: {
    readonly blinkPulse: number; // tile flash strength while the reveal runs out
    readonly revealPulse: number; // tile flash as each path tile lights
    readonly ghostPulse: number; // tile flash on the recall replay
    readonly revealHold: number; // s the whole path stays lit
    readonly urgent: number; // s at the end of the hold when tiles blink
    readonly blinkEvery: number;
    readonly stepOn: number; // s between tiles lighting
    readonly stepOff: number; // s between tiles going dark
    readonly ghostStep: number;
    readonly ghostHold: number; // s the tiles got right stay lit after a miss
    readonly abortAfter: number; // s off the floor before an attempt is dropped
    readonly maxTries: number; // wrong steps on one path before it changes
    readonly maxLateralRun: number;
    readonly forwardWeight: number;
    readonly lateralWeight: number;
    readonly rolls: number; // tries at a path inside the band before the closest is kept
    readonly turns: readonly [number, number];
    readonly maxRun: number;
    readonly length: readonly [number, number];
    readonly assistAfter: number; // misses before recalls get longer
    readonly assistStep: number; // s added per miss after that
    readonly assistMax: number; // most misses that add time
  };
  readonly frame: {
    readonly dormant: number; // edge and lamp tint before the trial is solved
    readonly cyan: number;
    readonly gold: number;
    readonly auraMargin: number; // m the glow spills past the grid
    readonly moteCount: number;
    readonly moteSpread: number; // m past the grid edge motes may start
    readonly moteScale: number;
    readonly lampOffset: number; // m past the grid edge the lamps stand
    readonly lit: number; // lamp colour of a row reached
    readonly lampOff: number; // brightness of an unlit lamp
    readonly lampOn: number;
    readonly lampGold: number;
    readonly solveEase: number; // 1/s
  };
  readonly markers: {
    readonly terminal: { readonly radius: number; readonly color: number };
    readonly start: {
      readonly color: number; // start tile rune glow
      readonly opacity: number;
    };
    readonly ease: number; // 1/s
  };
  readonly terminal: {
    readonly reach: number; // m from the terminal foot that E recalls
    readonly prompt: string;
    readonly light: {
      readonly offset: readonly [number, number, number]; // m, screen centre from the terminal foot in its own frame
      readonly intensity: number;
      readonly distance: number; // m
    };
    readonly colors: Readonly<Record<TerminalMode, number>>;
  };
}
