export type Action =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'sprint'
  | 'jump';

export type KeyBindings = Readonly<Record<Action, readonly string[]>>;
