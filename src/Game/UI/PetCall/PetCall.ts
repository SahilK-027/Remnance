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
  private readonly action: HTMLElement;
  private readonly icon: Element;
  private readonly stack: HudStack;
  private shown: PetCallView | null;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'PetCall');
    this.kicker = this.part('.pet-call-kicker');
    this.action = this.part('.pet-call-action');
    this.icon = PetCall.findIcon(this.element);
    this.shown = null;
    this.stack = stack;
    this.setElement();
  }

  public show(view: PetCallView | null): void {
    if (view?.text === this.shown?.text) return;
    this.shown = view;
    this.stack.setVisible(this.element, view !== null);
    if (!view) return;
    this.kicker.textContent = view.text;
    this.action.textContent = view.action;
    this.icon.setAttribute('href', `${NOTICES.iconSheet}#${view.icon}`);
  }

  public destroy(): void {
    this.element.remove();
  }

  private setElement(): void {
    this.part('[data-key="attack"]').textContent = keyLabel(
      KEY_BINDINGS.hunt[0],
    );
    this.stack.add(this.element);
  }

  private part(selector: string): HTMLElement {
    const element = this.element.querySelector<HTMLElement>(selector);
    if (!element) throw new Error(`PetCall template has no ${selector}`);
    return element;
  }

  private static findIcon(element: HTMLElement): Element {
    const icon = element.querySelector('.pet-call-icon');
    if (!icon) throw new Error('PetCall template has no icon');
    return icon;
  }
}
