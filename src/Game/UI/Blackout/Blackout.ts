import './blackout.scss';
import template from './blackout.html?raw';

export default class Blackout {
  private readonly element: HTMLElement;
  private darkness: number;

  public constructor() {
    this.element = Blackout.createElement();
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

  private static createElement(): HTMLElement {
    const host = document.createElement('template');
    host.innerHTML = template.trim();
    const element = host.content.firstElementChild;
    if (!(element instanceof HTMLElement)) {
      throw new Error('Blackout template has no element');
    }
    return element;
  }
}
