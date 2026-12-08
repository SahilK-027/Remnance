import './failFlash.scss';
import { elementFromTemplate } from '../../Utils/template';
import template from './failFlash.html?raw';

export default class FailFlash {
  private readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'FailFlash');
    document.body.appendChild(this.element);
  }

  public flash(): void {
    this.element.classList.remove('on');
    requestAnimationFrame(() => {
      this.element.classList.add('on');
    });
  }

  public destroy(): void {
    this.element.remove();
  }
}
