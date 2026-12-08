import './shrineLoader.scss';
import { ASSETS } from '../../../Config/assets';
import { SHRINE_LOADER, SHRINE_LOADERS } from '../../../Config/loader';
import type { ShrineHallName } from '../../../Types/shrines';
import { elementFromTemplate } from '../../Utils/template';
import LoaderBar from '../LoaderBar/LoaderBar';
import LoaderTips from '../LoaderTips/LoaderTips';
import template from './shrineLoader.html?raw';

export default class ShrineLoader {
  private static readonly FONTS = ['100px Remnant', '600 16px "Fira Sans"'];

  private readonly element: HTMLElement;
  private readonly wash: HTMLImageElement;
  private readonly bar: LoaderBar;
  private readonly tips: LoaderTips;
  private frameId: number; // requestAnimationFrame id, 0 while stopped
  private last: number; // ms, 0 before the first frame
  private shownFor: number; // s since the reveal, -1 before it
  private leftIn: number; // s left of the fade away, -1 while showing
  private onShown: (() => void) | null; // waiting close, run once minShown has passed
  private onLeft: (() => void) | null; // waiting close, run once faded away

  public constructor(name: ShrineHallName) {
    const entry = SHRINE_LOADERS[name];
    this.element = elementFromTemplate(template, 'ShrineLoader');
    const wash = this.element.querySelector('.shrine-loader-wash');
    const title = this.element.querySelector('.shrine-loader-name');
    const trial = this.element.querySelector('.shrine-loader-trial');
    if (!(wash instanceof HTMLImageElement) || !title || !trial) {
      throw new Error('ShrineLoader template is missing parts');
    }
    this.wash = wash;
    title.textContent = entry.name;
    trial.textContent = entry.trial;
    this.element.style.setProperty('--tint', entry.tint.join(','));
    this.bar = new LoaderBar();
    this.tips = new LoaderTips(entry.tips, 0);
    this.element.append(this.bar.element, this.tips.element);
    this.frameId = 0;
    this.last = 0;
    this.shownFor = -1;
    this.leftIn = -1;
    this.onShown = null;
    this.onLeft = null;
    document.body.appendChild(this.element);
    this.load().catch(console.error);
  }

  public get isCovering(): boolean {
    return this.leftIn < 0;
  }

  public set progress(progress: number) {
    this.bar.progress = Math.min(1, Math.max(0, progress));
  }

  public close(): Promise<void> {
    return new Promise((resolve) => {
      const leave = (): void => {
        this.leftIn = SHRINE_LOADER.leave;
        this.onLeft = resolve;
        this.element.classList.add('leaving');
      };
      if (this.shownFor < 0) {
        this.destroy();
        resolve();
      } else if (this.shownFor >= SHRINE_LOADER.minShown) leave();
      else this.onShown = leave;
    });
  }

  public destroy(): void {
    cancelAnimationFrame(this.frameId);
    this.frameId = 0;
    this.element.remove();
  }

  private async load(): Promise<void> {
    this.wash.src = ASSETS.shrineLoaderWatercolor.path;
    await Promise.all([
      this.wash.decode(),
      ...ShrineLoader.FONTS.map((font) => document.fonts.load(font)),
    ]);
    if (!this.element.isConnected) return;
    this.shownFor = 0;
    this.element.classList.add('shown');
    this.frameId = requestAnimationFrame(this.frame);
  }

  private readonly frame = (timestamp: number): void => {
    const delta = this.last === 0 ? 0 : (timestamp - this.last) / 1000;
    this.last = timestamp;
    this.frameId = requestAnimationFrame(this.frame);
    this.tips.update(delta);
    this.shownFor += delta;
    if (this.onShown && this.shownFor >= SHRINE_LOADER.minShown) {
      const leave = this.onShown;
      this.onShown = null;
      leave();
    }
    if (this.leftIn < 0) return;
    this.leftIn -= delta;
    if (this.leftIn > 0) return;
    const done = this.onLeft;
    this.destroy();
    done?.();
  };
}
