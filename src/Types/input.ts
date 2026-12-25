export type Action =
  | 'forward'
  | 'backward'
  | 'left'
  | 'right'
  | 'sprint'
  | 'jump'
  | 'archery'
  | 'sword'
  | 'switchWeapon'
  | 'interact'
  | 'ride'
  | 'whistle'
  | 'hunt'
  | 'glide'
  | 'torch'
  | 'scope'
  | 'heatView'
  | 'photo'
  | 'menu'
  | 'map'
  | 'inventory'
  | 'progress'
  | 'switchArrow'
  | 'mazeMap'
  | 'quickEat'
  | 'toolWheel';

export type KeyBindings = Readonly<Record<Action, readonly string[]>>;

export type PointerButton = 'left' | 'right' | 'middle';
