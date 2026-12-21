import './raceTimer.scss';
import type { TrialTimerView } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './raceTimer.html?raw';

export default class RaceTimer {
  private readonly element: HTMLElement;
  private readonly label: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly stack: HudStack;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'RaceTimer');
    this.label = this.part('.race-timer-label');
    this.fill = this.part('.race-timer-fill');
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: TrialTimerView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    if (this.label.textContent !== view.label)
      this.label.textContent = view.label;
    this.element.classList.toggle('urgent', view.isUrgent);
    this.fill.style.transform = `scaleX(${view.fraction.toFixed(3)})`;
  }

  public destroy(): void {
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`RaceTimer template has no ${selector}`);
    return element;
  }
}
