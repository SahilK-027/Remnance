import './ringCount.scss';
import { NOTICES } from '../../../Config/hud';
import type { RingTrialCount } from '../../../Types/ringTrial';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './ringCount.html?raw';

export default class RingCount {
  private readonly element: HTMLElement;
  private readonly taken: HTMLElement;
  private readonly total: HTMLElement;
  private readonly stack: HudStack;
  private shown: number; // rings on show, 0 while hidden

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'RingCount');
    this.taken = this.part('.ring-count-taken');
    this.total = this.part('.ring-count-total');
    this.shown = 0;
    this.stack = stack;
    this.setElement();
  }

  public show(count: RingTrialCount | null): void {
    const taken = count?.taken ?? 0;
    if (taken === this.shown) return;
    this.shown = taken;
    this.stack.setVisible(this.element, taken > 0);
    if (!count || taken === 0) return;
    this.taken.textContent = String(taken);
    this.total.textContent = ` / ${String(count.total)}`;
    this.element.classList.toggle('full', taken === count.total);
    this.element.classList.remove('bump');
    this.element.getBoundingClientRect();
    this.element.classList.add('bump');
  }

  public destroy(): void {
    this.element.remove();
  }

  private setElement(): void {
    this.part('use').setAttribute('href', `${NOTICES.iconSheet}#trial-ring`);
    this.stack.add(this.element);
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`RingCount template has no ${selector}`);
    return element;
  }
}
