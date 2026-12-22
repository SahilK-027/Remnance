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
  | 'ride'
  | 'whistle'
  | 'hunt'
  | 'glide'
  | 'torch'
  | 'scope'
  | 'heatView'
  | 'menu'
  | 'map'
  | 'inventory'
  | 'switchArrow'
  | 'mazeMap'
  | 'quickEat';

export type KeyBindings = Readonly<Record<Action, readonly string[]>>;

export type PointerButton = 'left' | 'right' | 'middle';
