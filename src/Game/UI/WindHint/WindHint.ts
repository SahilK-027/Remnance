import './windHint.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './windHint.html?raw';

export default class WindHint {
  private readonly element: HTMLElement;
  private readonly stack: HudStack;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'WindHint');
    const aim = this.element.querySelector('.wind-hint-aim');
    if (!aim) throw new Error('WindHint template has no aim key');
    aim.textContent = keyLabel(KEY_BINDINGS.archery[0]);
    this.stack = stack;
    stack.add(this.element);
  }

  public show(isShown: boolean): void {
    this.stack.setVisible(this.element, isShown);
  }

  public destroy(): void {
    this.element.remove();
  }
}
