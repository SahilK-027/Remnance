import './toast.scss';
import { NOTICES } from '../../../Config/hud';
import type { ToastRequest } from '../../../Types/hud';
import { keyText } from '../../Utils/keyText';
import { elementFromTemplate } from '../../Utils/template';
import template from './toast.html?raw';

export default class Toast {
  private readonly icon: Element;
  private readonly text: HTMLElement;

  public readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'Toast');
    const icon = this.element.querySelector('.toast-icon');
    const text = this.element.querySelector<HTMLElement>('.toast-text');
    if (!icon || !text) throw new Error('Toast template is missing parts');
    this.icon = icon;
    this.text = text;
  }

  public set(request: ToastRequest): void {
    this.icon.setAttribute(
      'href',
      `${NOTICES.iconSheet}#${request.icon ?? 'info'}`,
    );
    this.text.replaceChildren(...keyText(request.text));
    this.element.dataset.kind = request.kind ?? 'info';
  }
}
