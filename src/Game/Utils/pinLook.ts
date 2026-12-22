import { MARKERS } from '../../Config/mainMap';
import type { MarkerLook, MarkerPin } from '../../Types/mainMap';
import { cssHex } from './cssColor';

export function pinColors(pin: MarkerPin): MarkerLook {
  return MARKERS.looks[pin.tint ?? pin.kind];
}

export function setPinLook(element: HTMLElement, pin: MarkerPin): void {
  const kind = pin.kind;
  const tint = pin.tint ?? kind;
  if (element.dataset.kind === kind && element.dataset.tint === tint) return;
  element.dataset.kind = kind;
  element.dataset.tint = tint;
  const look = pinColors(pin);
  element.style.setProperty('--mark', cssHex(look.color));
  element.style.setProperty('--glow', cssHex(look.glow));
  element.classList.toggle('food', kind === 'food');
}
