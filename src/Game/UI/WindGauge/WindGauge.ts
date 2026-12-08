import './windGauge.scss';
import { SHRINE_HUD } from '../../../Config/shrineHud';
import type { WindHudView } from '../../../Types/shrineHud';
import { shortestAngle } from '../../Utils/angle';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './windGauge.html?raw';

export default class WindGauge {
  private static readonly STILL = 1e-4; // rad the needle may be off before it stops easing

  private readonly element: HTMLElement;
  private readonly arrow: SVGGElement;
  private readonly value: HTMLElement;
  private readonly bars: HTMLElement[];
  private readonly roundName: HTMLElement;
  private readonly distance: HTMLElement;
  private readonly stack: HudStack;
  private angle: number; // rad shown, eased toward the wind
  private shownSpeed: number; // m/s, -1 before the first view
  private shownFor: number; // s the trial has wanted the gauge

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'WindGauge');
    const arrow = this.element.querySelector('.wind-gauge-arrow');
    const value = this.element.querySelector<HTMLElement>('.wind-gauge-value');
    const bars = this.element.querySelector('.wind-gauge-bars');
    const roundName = this.element.querySelector<HTMLElement>(
      '.wind-gauge-round-name',
    );
    const distance = this.element.querySelector<HTMLElement>(
      '.wind-gauge-distance',
    );
    if (
      !(arrow instanceof SVGGElement) ||
      !value ||
      !bars ||
      !roundName ||
      !distance
    ) {
      throw new Error('WindGauge template is missing parts');
    }
    this.arrow = arrow;
    this.value = value;
    this.roundName = roundName;
    this.distance = distance;
    this.bars = Array.from({ length: SHRINE_HUD.windBars }, () =>
      document.createElement('i'),
    );
    bars.replaceChildren(...this.bars);
    this.angle = 0;
    this.shownSpeed = -1;
    this.shownFor = 0;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(
    view: WindHudView | null,
    cameraYaw: number,
    delta: number,
  ): void {
    this.shownFor = view?.isShown ? this.shownFor + delta : 0;
    const isShown = this.shownFor >= SHRINE_HUD.windDelay;
    this.stack.setVisible(this.element, isShown);
    if (!view || !isShown) return;
    this.setRound(view);
    this.setSpeed(view.speed);
    const windYaw = (view.side * Math.PI) / 2;
    const turn = shortestAngle(this.angle, windYaw - cameraYaw);
    if (Math.abs(turn) < WindGauge.STILL) return;
    this.angle += turn * Math.min(1, delta * SHRINE_HUD.windEase);
    const degrees = (this.angle * 180) / Math.PI;
    this.arrow.setAttribute('transform', `rotate(${degrees.toFixed(2)} 50 50)`);
  }

  public destroy(): void {
    this.element.remove();
  }

  private setRound(view: WindHudView): void {
    const name = `Round ${String(view.round)} of ${String(view.rounds)}`;
    if (this.roundName.textContent !== name) this.roundName.textContent = name;
    const distance = `Target at ${String(view.distance)} m`;
    if (this.distance.textContent !== distance) {
      this.distance.textContent = distance;
    }
  }

  private setSpeed(speed: number): void {
    const rounded = Math.round(speed * 2) / 2;
    if (rounded === this.shownSpeed) return;
    this.shownSpeed = rounded;
    this.value.textContent = Number.isInteger(rounded)
      ? String(rounded)
      : rounded.toFixed(1);
    const lit = Math.max(
      1,
      Math.min(this.bars.length, Math.ceil(speed / SHRINE_HUD.windPerBar)),
    );
    for (const [index, bar] of this.bars.entries()) {
      bar.classList.toggle('on', index < lit);
    }
  }
}
