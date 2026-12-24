import './petRest.scss';
import { NOTICES } from '../../../Config/hud';
import type { PetRestView } from '../../../Types/hud';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './petRest.html?raw';

export default class PetRest {
  private readonly element: HTMLElement;
  private readonly bar: SVGElement;
  private readonly time: HTMLElement;
  private readonly name: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly stack: HudStack;
  private shownSeconds: number;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'PetRest');
    const bar = this.element.querySelector('.pet-rest-bar');
    const icon = this.element.querySelector('.pet-rest-icon');
    if (!(bar instanceof SVGElement) || !icon) {
      throw new Error('PetRest template is missing parts');
    }
    icon.setAttribute('href', `${NOTICES.iconSheet}#paw`);
    this.bar = bar;
    this.time = this.part('.pet-rest-time');
    this.name = this.part('.pet-rest-name');
    this.hint = this.part('.pet-rest-hint');
    this.shownSeconds = -1;
    this.stack = stack;
    stack.add(this.element);
  }

  public update(view: PetRestView | null): void {
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    const { name, left, total, hint } = view;
    if (this.name.textContent !== name) {
      this.name.textContent = name;
      this.hint.textContent = hint;
    }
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

  private part(selector: string): HTMLElement {
    return templatePart(this.element, selector, HTMLElement, 'PetRest');
  }
}
