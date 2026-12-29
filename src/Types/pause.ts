export type PauseReason =
  | 'hidden'
  | 'blur'
  | 'menu'
  | 'map'
  | 'wheel'
  | 'switcher'
  | 'photo'
  | 'debug'
  | 'intro'
  | 'quality'
  | 'ending';

export interface PauseEvents {
  paused: undefined;
  resumed: undefined;
  changed: undefined;
}
