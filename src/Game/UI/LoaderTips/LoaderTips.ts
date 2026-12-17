import './loaderTips.scss';
import { LOADER } from '../../../Config/loader';
import { elementFromTemplate } from '../../Utils/template';
import template from './loaderTips.html?raw';

export default class LoaderTips {
  private static readonly MAX_DELTA = 0.1; // s, a frame back from a hidden tab does not skip the tip ahead

  private readonly text: HTMLElement;
  private readonly tips: readonly string[];
  private index: number;
  private elapsed: number; // s since the tip changed
  private isFading: boolean;

  public readonly element: HTMLElement;

  public constructor(tips: readonly string[], index: number) {
    this.element = elementFromTemplate(template, 'LoaderTips');
    const text = this.element.querySelector('.loader-tips-text');
    if (!(text instanceof HTMLElement)) {
      throw new Error('LoaderTips template has no text');
    }
    this.text = text;
    this.tips = tips;
    this.index = index % tips.length;
    this.elapsed = 0;
    this.isFading = false;
    this.text.textContent = tips[this.index] ?? '';
  }

  public update(delta: number): void {
    this.elapsed += Math.min(delta, LoaderTips.MAX_DELTA);
    if (!this.isFading && this.elapsed >= LOADER.tipEvery) {
      this.isFading = true;
      this.text.classList.add('out');
    }
    if (this.isFading && this.elapsed >= LOADER.tipEvery + LOADER.tipFade) {
      this.isFading = false;
      this.elapsed -= LOADER.tipEvery;
      this.index = (this.index + 1) % this.tips.length;
      this.text.textContent = this.tips[this.index] ?? '';
      this.text.classList.remove('out');
    }
  }
}
