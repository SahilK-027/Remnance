import './kiroRest.scss';
import { NOTICES } from '../../../Config/hud';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './kiroRest.html?raw';

export default class KiroRest {
  private readonly element: HTMLElement;
  private readonly bar: SVGElement;
  private readonly time: HTMLElement;
  private readonly stack: HudStack;
  private shownSeconds: number;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'KiroRest');
    const bar = this.element.querySelector('.kiro-rest-bar');
    const icon = this.element.querySelector('.kiro-rest-icon');
    const time = this.element.querySelector<HTMLElement>('.kiro-rest-time');
    if (!(bar instanceof SVGElement) || !icon || !time) {
      throw new Error('KiroRest template is missing parts');
    }
    icon.setAttribute('href', `${NOTICES.iconSheet}#paw`);
    this.bar = bar;
    this.time = time;
    this.shownSeconds = -1;
    this.stack = stack;
    stack.add(this.element);
  }

  public update(left: number, total: number): void {
    this.stack.setVisible(this.element, left > 0);
    if (left <= 0) return;
    this.bar.style.strokeDashoffset = String(100 * (1 - left / total));
    const seconds = Math.ceil(left);
    if (seconds === this.shownSeconds) return;
    this.shownSeconds = seconds;
    const minutes = Math.floor(seconds / 60);
    this.time.textContent = `${String(minutes)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  public destroy(): void {
    this.element.remove();
  }
}
