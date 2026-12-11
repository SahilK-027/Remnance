import './shrinePrompt.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import type { Action } from '../../../Types/input';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import type HudStack from '../Hud/HudStack';
import template from './shrinePrompt.html?raw';

export default class ShrinePrompt {
  private readonly element: HTMLElement;
  private readonly label: HTMLElement;
  private readonly key: HTMLElement;
  private readonly stack: HudStack;

  public constructor(stack: HudStack) {
    this.element = elementFromTemplate(template, 'ShrinePrompt');
    const label = this.element.querySelector<HTMLElement>(
      '.shrine-prompt-label',
    );
    if (!label) throw new Error('ShrinePrompt template has no label');
    this.label = label;
    const key = this.element.querySelector<HTMLElement>('.shrine-prompt-key');
    if (!key) throw new Error('ShrinePrompt template has no key');
    this.key = key;
    key.textContent = keyLabel(KEY_BINDINGS.interact[0]);
    this.stack = stack;
    stack.add(this.element);
  }

  public show(text: string | null, action: Action = 'interact'): void {
    if (text && this.label.textContent !== text) this.label.textContent = text;
    const key = keyLabel(KEY_BINDINGS[action][0]);
    if (this.key.textContent !== key) this.key.textContent = key;
    this.stack.setVisible(this.element, text !== null);
  }

  public destroy(): void {
    this.element.remove();
  }
}
