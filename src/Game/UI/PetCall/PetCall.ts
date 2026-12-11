import './petCall.scss';
import { NOTICES } from '../../../Config/hud';
import { KEY_BINDINGS } from '../../../Config/input';
import type { PetCallView } from '../../../Types/hud';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './petCall.html?raw';

export default class PetCall {
  private readonly element: HTMLElement;
  private readonly kicker: HTMLElement;
  private readonly icon: Element;
  private readonly stack: HudStack;
  private shown: PetCallView | null;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'PetCall');
    this.kicker = this.part('.pet-call-kicker');
    const icon = this.element.querySelector('.pet-call-icon');
    if (!icon) throw new Error('PetCall template has no icon');
    this.icon = icon;
    this.part('[data-key="attack"]').textContent = keyLabel(
      KEY_BINDINGS.hunt[0],
    );
    this.part('[data-key="stay"]').textContent = keyLabel(
      KEY_BINDINGS.finish[0],
    );
    this.shown = null;
    this.stack = stack;
    stack.add(this.element);
  }

  public show(view: PetCallView | null): void {
    if (view?.text === this.shown?.text) return;
    this.shown = view;
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    this.kicker.textContent = view.text;
    this.icon.setAttribute('href', `${NOTICES.iconSheet}#${view.icon}`);
  }

  public destroy(): void {
    this.element.remove();
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`PetCall template has no ${selector}`);
    return element;
  }
}
