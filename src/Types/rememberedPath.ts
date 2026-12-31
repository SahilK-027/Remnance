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
  reveal: { readonly triesLeft: number | null }; // null when the look was free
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
  readonly lightScale: THREE.Vector2;
}

export interface TrialTileLook {
  readonly geometry: THREE.BufferGeometry;
  readonly marble: THREE.Texture;
  readonly normal: THREE.Texture;
  readonly surface: THREE.Texture; // r ambient occlusion, g roughness, b rune mask the glow lights
  readonly lamp: THREE.BufferGeometry;
}

export interface TileGridSetup {
  readonly parent: THREE.Object3D;
  readonly centre: THREE.Vector3;
  readonly floor: THREE.MeshStandardMaterial;
  readonly mapping: FloorMapping;
  readonly look: TrialTileLook;
  readonly shafts: readonly ShrineShaft[];
}

export interface RememberedPathConfig {
  readonly grid: {
    readonly cols: number;
    readonly rows: number;
    readonly tile: number;
    readonly gap: number;
    readonly height: number;
    readonly maxStepHeight: number;
    readonly failLock: number;
    readonly glowRate: number;
    readonly pulseDecay: number;
    readonly failWave: number;
    readonly solveWave: number;
    readonly marbleSpan: number;
    readonly shaftLight: { readonly color: number; readonly strength: number };
    readonly reflection: number;
    readonly flow: number;
    readonly pulse: number;
    readonly solve: number;
    readonly states: Readonly<
      Record<TileState, { readonly color: number; readonly intensity: number }>
    >;
  };
  readonly path: {
    readonly blinkPulse: number;
    readonly revealPulse: number;
    readonly ghostPulse: number;
    readonly revealHold: number;
    readonly urgent: number;
    readonly blinkEvery: number;
    readonly stepOn: number;
    readonly stepOff: number;
    readonly ghostStep: number;
    readonly ghostHold: number;
    readonly abortAfter: number;
    readonly maxTries: number;
    readonly maxLateralRun: number;
    readonly forwardWeight: number;
    readonly lateralWeight: number;
    readonly rolls: number;
    readonly turns: readonly [number, number];
    readonly maxRun: number;
    readonly length: readonly [number, number];
    readonly assistAfter: number;
    readonly assistStep: number;
    readonly assistMax: number;
  };
  readonly frame: {
    readonly dormant: number;
    readonly cyan: number;
    readonly gold: number;
    readonly auraMargin: number;
    readonly moteCount: number;
    readonly moteSpread: number;
    readonly moteScale: number;
    readonly lampOffset: number;
    readonly lit: number;
    readonly lampOff: number;
    readonly lampOn: number;
    readonly lampGold: number;
    readonly solveEase: number;
  };
  readonly markers: {
    readonly terminal: { readonly radius: number; readonly color: number };
    readonly start: {
      readonly color: number;
      readonly opacity: number;
    };
    readonly ease: number;
  };
  readonly terminal: {
    readonly reach: number;
    readonly prompt: string;
    readonly promptAgain: string;
    readonly promptLast: string;
    readonly light: {
      readonly offset: readonly [number, number, number];
      readonly intensity: number;
      readonly distance: number;
    };
    readonly colors: Readonly<Record<TerminalMode, number>>;
  };
}
