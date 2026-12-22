export type PauseReason =
  | 'hidden'
  | 'blur'
  | 'menu'
  | 'map'
  | 'wheel'
  | 'debug'
  | 'ending';

export interface PauseEvents {
  paused: undefined;
  resumed: undefined;
  changed: undefined;
}
