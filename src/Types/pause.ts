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
  | 'ending';

export interface PauseEvents {
  paused: undefined;
  resumed: undefined;
  changed: undefined;
}
