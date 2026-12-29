import type { Action } from './input';

export type HintMouse = 'rightClick' | 'click';

export type HintKey = Action | HintMouse;

export type ControlHintsView =
  | 'bow'
  | 'stick'
  | 'bone'
  | 'sword'
  | 'aimKey'
  | 'aimMouse'
  | 'gliding'
  | 'riding'
  | 'ridingBear'
  | 'callHorse';

export interface ControlHintRow {
  readonly keys: readonly HintKey[];
  readonly label: string;
}

export interface ControlHintsConfig {
  readonly mouse: Readonly<Record<HintMouse, string>>;
  readonly views: Readonly<Record<ControlHintsView, readonly ControlHintRow[]>>;
}
