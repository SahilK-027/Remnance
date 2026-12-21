import './trialCountdown.scss';
import { elementFromTemplate } from '../../Utils/template';
import template from './trialCountdown.html?raw';

export default class TrialCountdown {
  private readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'TrialCountdown');
    document.body.appendChild(this.element);
  }

  public show(text: string): void {
    this.element.textContent = text;
    this.element.classList.remove('on');
    requestAnimationFrame(() => {
      this.element.classList.add('on');
    });
  }

  public hide(): void {
    this.element.textContent = '';
  }

  public destroy(): void {
    this.element.remove();
  }
}
