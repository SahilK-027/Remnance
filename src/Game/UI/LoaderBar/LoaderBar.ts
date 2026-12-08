import './loaderBar.scss';
import { elementFromTemplate } from '../../Utils/template';
import template from './loaderBar.html?raw';

export default class LoaderBar {
  private static readonly STEP = 0.002; // smaller changes keep the last width

  private readonly fill: HTMLElement;
  private shown: number; // 0 to 1, -1 before the first write

  public readonly element: HTMLElement;

  public constructor() {
    this.element = elementFromTemplate(template, 'LoaderBar');
    const fill = this.element.querySelector('.loader-bar-fill');
    if (!(fill instanceof HTMLElement)) {
      throw new Error('LoaderBar template has no fill');
    }
    this.fill = fill;
    this.shown = -1;
  }

  public set progress(progress: number) {
    if (progress === this.shown) return;
    if (Math.abs(progress - this.shown) < LoaderBar.STEP && progress !== 1)
      return;
    this.shown = progress;
    this.fill.style.width = `${String(progress * 100)}%`;
  }

  public hide(): void {
    this.element.classList.add('done');
  }
}
