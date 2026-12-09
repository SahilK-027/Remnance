import { MARKERS } from '../../Config/mainMap';
import type { MarkerKind } from '../../Types/mainMap';
import { cssHex } from './cssColor';

export function setPinLook(element: HTMLElement, kind: MarkerKind): void {
  if (element.dataset.kind === kind) return;
  element.dataset.kind = kind;
  const look = MARKERS.looks[kind];
  element.style.setProperty('--mark', cssHex(look.color));
  element.style.setProperty('--glow', cssHex(look.glow));
  element.classList.toggle('food', kind === 'food');
}
