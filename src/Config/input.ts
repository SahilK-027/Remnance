import type { KeyBindings } from '../Types/input';

export const KEY_BINDINGS = {
  forward: ['KeyW', 'ArrowUp'],
  backward: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  archery: ['KeyB'],
  aim: ['KeyQ'],
  interact: ['KeyE'],
  finish: ['KeyF'],
  hunt: ['KeyR'],
  glide: ['KeyG'],
  torch: ['KeyT'],
  menu: ['Escape'],
  map: ['KeyM'],
  inventory: ['KeyI'],
  switchArrow: ['KeyV'],
  mazeMap: ['KeyZ'],
  quickEat: ['Digit1'],
} as const satisfies KeyBindings;
