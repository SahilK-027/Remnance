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
  shown: Uint8Array; // path tiles lit right now, in path order
  readonly isStepped: (cell: PathCell) => boolean;
  playerCell: number; // col + row * cols, -1 off the floor
}

export interface MazeMapView {
  layout: MazeLayout;
  version: number; // grows with every new layout, so the drawing rebuilds once
  column: number; // Inyo, in cells from the maze's left edge
  row: number; // Inyo, in cells from the entrance edge
  isInside: boolean;
  isOpen: boolean;
  note: string;
  chip: string; // the map chip's label
}

export interface WindHudView {
  isShown: boolean;
  round: number; // 1 based
  rounds: number;
  distance: number; // m from the mark to the target
  speed: number; // m/s
  side: number; // -1 or 1, the way the wind blows along hall x
  score: number;
  passScore: number;
  arrowsLeft: number;
  arrows: number; // per run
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
  readonly at: { readonly x: number; readonly y: number; readonly z: number }; // world
  readonly isBig: boolean;
  readonly isMiss: boolean;
}

export interface MazeChipEvents {
  pressed: undefined;
}

export interface ShrineHudConfig {
  readonly windEase: number; // per s, gauge needle follow
  readonly windDelay: number; // s the gauge waits after the score panel, so the hall's pennants are read first
  readonly windBars: number;
  readonly windPerBar: number; // m/s each lit strength bar stands for
  readonly lowArrows: number; // arrows left from which the count turns red
  readonly mazePad: number; // cells of margin round the maze drawing
  readonly mazeYou: number; // cells, size of Inyo's arrow on the maze map
}
