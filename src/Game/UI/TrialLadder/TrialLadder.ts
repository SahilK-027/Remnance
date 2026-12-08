import './trialLadder.scss';
import type { TrialLadderView } from '../../../Types/shrineHud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './trialLadder.html?raw';

export default class TrialLadder {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;
  private pips: HTMLElement[];
  private reached: number;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'TrialLadder');
    this.pips = [];
    this.reached = 0;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: TrialLadderView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    if (this.pips.length !== view.rows) this.build(view.rows);
    if (view.reached === this.reached) return;
    for (const [row, pip] of this.pips.entries()) {
      const isOn = row < view.reached;
      if (isOn && !pip.classList.contains('on')) TrialLadder.pop(pip);
      pip.classList.toggle('on', isOn);
    }
    this.reached = view.reached;
  }

  public destroy(): void {
    this.element.remove();
  }

  private build(rows: number): void {
    this.pips = Array.from({ length: rows }, () => document.createElement('i'));
    this.element.replaceChildren(...this.pips);
    this.reached = 0;
  }

  private static pop(pip: HTMLElement): void {
    pip.classList.remove('pop');
    requestAnimationFrame(() => {
      pip.classList.add('pop');
    });
  }
}
