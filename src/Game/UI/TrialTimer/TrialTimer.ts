import './trialTimer.scss';
import type { TrialTimerView } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './trialTimer.html?raw';

export default class TrialTimer {
  private readonly element: HTMLElement;
  private readonly label: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly stack: HudStack;
  private shownFraction: number; // -1 before the first view

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'TrialTimer');
    const label = this.element.querySelector<HTMLElement>('.trial-timer-label');
    const fill = this.element.querySelector<HTMLElement>('.trial-timer-fill');
    if (!label || !fill)
      throw new Error('TrialTimer template is missing parts');
    this.label = label;
    this.fill = fill;
    this.shownFraction = -1;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: TrialTimerView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    if (this.label.textContent !== view.label) {
      this.label.textContent = view.label;
    }
    this.element.classList.toggle('urgent', view.isUrgent);
    const fraction = Math.round(view.fraction * 1000) / 1000;
    if (fraction === this.shownFraction) return;
    this.shownFraction = fraction;
    this.fill.style.transform = `scaleX(${String(fraction)})`;
  }

  public destroy(): void {
    this.element.remove();
  }
}
