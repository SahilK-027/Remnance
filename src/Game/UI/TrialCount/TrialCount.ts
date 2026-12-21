import './trialCount.scss';
import { NOTICES } from '../../../Config/hud';
import type { HudIcon } from '../../../Types/hud';
import type { TrialTally } from '../../../Types/trialTally';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './trialCount.html?raw';

export default class TrialCount {
  private readonly element: HTMLElement;
  private readonly taken: HTMLElement;
  private readonly total: HTMLElement;
  private readonly stack: HudStack;
  private shown: number; // taken on show, 0 while hidden

  public constructor(stack: HudStack, icon: HudIcon) {
    this.element = elementFromTemplate(template, 'TrialCount');
    this.taken = this.part('.trial-count-taken');
    this.total = this.part('.trial-count-total');
    this.shown = 0;
    this.stack = stack;
    this.setElement(icon);
  }

  public show(count: TrialTally | null): void {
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

  private setElement(icon: HudIcon): void {
    this.part('use').setAttribute('href', `${NOTICES.iconSheet}#${icon}`);
    this.stack.add(this.element);
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`TrialCount template has no ${selector}`);
    return element;
  }
}
