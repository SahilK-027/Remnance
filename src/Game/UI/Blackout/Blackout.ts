import './blackout.scss';
import { elementFromTemplate } from '../../Utils/template';
import template from './blackout.html?raw';

export default class Blackout {
  private readonly element: HTMLElement;
  private darkness: number;

  public constructor() {
    this.element = elementFromTemplate(template, 'Blackout');
    this.darkness = 0;
    document.body.appendChild(this.element);
  }

  public update(darkness: number): void {
    if (darkness === this.darkness) return;
    this.darkness = darkness;
    this.element.style.opacity = String(darkness);
  }

  public destroy(): void {
    this.element.remove();
  }
}
