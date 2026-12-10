export type PauseReason = 'hidden' | 'blur' | 'menu' | 'map' | 'debug';

export interface PauseEvents {
  paused: undefined;
  resumed: undefined;
  changed: undefined; // any reason added or removed
}
