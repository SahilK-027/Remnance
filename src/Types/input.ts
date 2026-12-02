export type Action =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'sprint'
  | 'jump'
  | 'archery'
  | 'aim'
  | 'interact'
  | 'finish'
  | 'hunt'
  | 'glide';

export type KeyBindings = Readonly<Record<Action, readonly string[]>>;

export type PointerButton = 'left' | 'right' | 'middle';
