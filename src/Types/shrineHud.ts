import type { MazeLayout } from './maze';
import type { PathCell } from './rememberedPath';

export interface TrialTimerView {
  fraction: number; // 1 to 0, what is left of the look
  label: string;
  isUrgent: boolean;
}

export interface TrialLadderView {
  reached: number;
  rows: number;
}

export interface PathMapView {
  readonly cols: number;
  readonly rows: number;
  path: readonly PathCell[];
  shown: Uint8Array;
  readonly isStepped: (cell: PathCell) => boolean;
  playerCell: number; // col + row * cols, -1 off the floor
}

export interface MazeMapView {
  layout: MazeLayout;
  version: number; // grows with every new layout, so the drawing rebuilds once
  column: number;
  row: number;
  heading: number | null; // way the arrow points, null follows Inyo
  isInside: boolean;
  isOpen: boolean;
  left: number; // time until the map closes
  whole: number; // time it shows in all
  note: string;
  chip: string;
}

export interface WindHudView {
  isShown: boolean;
  round: number;
  rounds: number;
  distance: number;
  speed: number;
  side: number; // -1 or 1, the way the wind blows along hall x
  score: number;
  passScore: number;
  arrowsLeft: number;
  arrows: number;
}

export interface TrialHudView {
  timer: TrialTimerView | null;
  ladder: TrialLadderView | null;
  pathMap: PathMapView | null;
  mazeMap: MazeMapView | null;
  wind: WindHudView | null;
}

export interface TrialHit {
  readonly text: string;
  readonly at: { readonly x: number; readonly y: number; readonly z: number };
  readonly isBig: boolean;
  readonly isMiss: boolean;
}

export interface MazeChipEvents {
  pressed: undefined;
}

export interface ShrineHudConfig {
  readonly windEase: number;
  readonly windDelay: number; // time the gauge waits after the score panel, so the hall's pennants are read first
  readonly windBars: number;
  readonly windPerBar: number;
  readonly lowArrows: number;
  readonly mazePad: number;
  readonly mazeYou: number;
}
