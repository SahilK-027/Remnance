import './objective.scss';
import type { ObjectiveView } from '../../../Types/hud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './objective.html?raw';

export default class Objective {
  private readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly count: HTMLElement;
  private readonly reason: HTMLElement;
  private readonly needle: SVGElement;
  private readonly arc: SVGElement;
  private readonly glow: SVGElement;
  private readonly stack: HudStack;
  private shownProgress: number; // percent, -1 before the first view

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'Objective');
    this.title = this.part('.objective-title');
    this.count = this.part('.objective-count');
    this.reason = this.part('.objective-reason');
    this.needle = this.svgPart('.objective-needle');
    this.arc = this.svgPart('.objective-arc');
    this.glow = this.svgPart('.objective-glow');
    this.shownProgress = -1;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: ObjectiveView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    if (this.title.textContent !== view.title) {
      this.title.textContent = view.title;
    }
    const count = view.count ?? '';
    if (this.count.textContent !== count) this.count.textContent = count;
    if (this.reason.textContent !== view.reason) {
      this.reason.textContent = view.reason;
    }
    this.element.classList.toggle('free', view.angle === null);
    if (view.angle !== null) {
      this.needle.style.transform = `rotate(${view.angle.toFixed(3)}rad)`;
    }
    this.element.style.setProperty(
      '--objective-tint',
      `#${view.tint.toString(16).padStart(6, '0')}`,
    );
    this.setProgress(Math.round(view.progress * 100));
  }

  public destroy(): void {
    this.element.remove();
  }

  private setProgress(percent: number): void {
    if (percent === this.shownProgress) return;
    const grew = this.shownProgress >= 0 && percent > this.shownProgress;
    this.shownProgress = percent;
    this.arc.setAttribute('stroke-dasharray', `${String(percent)} 100`);
    if (!grew) return;
    this.glow.classList.remove('pulse');
    requestAnimationFrame(() => {
      this.glow.classList.add('pulse');
    });
  }

  private part(selector: string): HTMLElement {
    const found = this.element.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`Objective template has no ${selector}`);
    return found;
  }

  private svgPart(selector: string): SVGElement {
    const found = this.element.querySelector(selector);
    if (!(found instanceof SVGElement)) {
      throw new Error(`Objective template has no ${selector}`);
    }
    return found;
  }
}
