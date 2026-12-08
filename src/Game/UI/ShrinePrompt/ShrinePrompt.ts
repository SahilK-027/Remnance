import './shrinePrompt.scss';
import { KEY_BINDINGS } from '../../../Config/input';
import { keyLabel } from '../../Utils/keyLabel';
import { elementFromTemplate } from '../../Utils/template';
import template from './shrinePrompt.html?raw';

export default class ShrinePrompt {
  private readonly element: HTMLElement;
  private readonly label: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'ShrinePrompt');
    const label = this.element.querySelector<HTMLElement>(
      '.shrine-prompt-label',
    );
    if (!label) throw new Error('ShrinePrompt template has no label');
    this.label = label;
    const key = this.element.querySelector<HTMLElement>('.shrine-prompt-key');
    if (!key) throw new Error('ShrinePrompt template has no key');
    key.textContent = keyLabel(KEY_BINDINGS.interact[0]);
    document.body.appendChild(this.element);
  }

  public show(text: string | null): void {
    if (text && this.label.textContent !== text) this.label.textContent = text;
    this.element.classList.toggle('visible', text !== null);
  }

  public destroy(): void {
    this.element.remove();
  }
}
