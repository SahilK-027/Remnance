import './crosshair.scss';
import { elementFromTemplate } from '../../Utils/template';
import template from './crosshair.html?raw';

export default class Crosshair {
  private readonly element: HTMLElement;
  private shown: boolean;

  public constructor() {
    this.element = elementFromTemplate(template, 'Crosshair');
    this.shown = false;
    document.body.appendChild(this.element);
  }

  public update(show: boolean): void {
    if (show === this.shown) return;
    this.shown = show;
    this.element.classList.toggle('visible', show);
  }

  public destroy(): void {
    this.element.remove();
  }
}
