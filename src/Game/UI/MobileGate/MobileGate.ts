import './mobileGate.scss';
import { MOBILE_GATE } from '../../../Config/mobileGate';
import { elementFromTemplate } from '../../Utils/template';
import template from './mobileGate.html?raw';

export function isGatedDevice(): boolean {
  if (Math.min(screen.width, screen.height) < MOBILE_GATE.minScreenSide)
    return true;
  if (window.matchMedia(MOBILE_GATE.finePointer).matches) return false;
  const hasTouch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window;
  return hasTouch || MOBILE_GATE.mobileAgent.test(navigator.userAgent);
}

export function showMobileGate(): void {
  document.body.appendChild(elementFromTemplate(template, 'MobileGate'));
}
