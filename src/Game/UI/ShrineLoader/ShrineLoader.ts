import './shrineLoader.scss';
import { ASSETS } from '../../../Config/assets';
import { SHRINE_LOADER, SHRINE_LOADERS } from '../../../Config/loader';
import type { ShrineHallName } from '../../../Types/shrines';
import { nextFrame } from '../../Utils/nextFrame';
import { elementFromTemplate } from '../../Utils/template';
import LoaderBar from '../LoaderBar/LoaderBar';
import LoaderTips from '../LoaderTips/LoaderTips';
import template from './shrineLoader.html?raw';

export default class ShrineLoader {
  private static readonly FONTS = ['100px Remnant', '600 16px "Fira Sans"'];

  private static readonly MAX_DELTA = 0.1; // so one long freeze does not use up the wait or the fade

  private readonly element: HTMLElement;
  private readonly wash: HTMLCanvasElement;
  private readonly tint: string;
  private readonly bar: LoaderBar;
  private readonly tips: LoaderTips;
  private frameId: number;
  private last: number;
  private shownFor: number; // time since the reveal, -1 before it
  private leftIn: number; // time left of the fade away, -1 while showing
  private onShown: (() => void) | null;
  private onLeft: (() => void) | null;

  public readonly shown: Promise<void>; // the screen is painted and moving, heavy work may start

  public constructor(name: ShrineHallName) {
    const entry = SHRINE_LOADERS[name];
    this.element = elementFromTemplate(template, 'ShrineLoader');
    const wash = this.element.querySelector('.shrine-loader-wash');
    const title = this.element.querySelector('.shrine-loader-name');
    const trial = this.element.querySelector('.shrine-loader-trial');
    if (!(wash instanceof HTMLCanvasElement) || !title || !trial) {
      throw new Error('ShrineLoader template is missing parts');
    }
    this.wash = wash;
    title.textContent = entry.name;
    trial.textContent = entry.trial;
    this.tint = entry.tint.join(',');
    this.element.style.setProperty('--tint', this.tint);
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
    this.shown = this.load().catch(console.error);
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
    const image = new Image();
    image.src = ASSETS.shrineLoaderWatercolor.path;
    await Promise.all([
      image.decode(),
      ...ShrineLoader.FONTS.map((font) => document.fonts.load(font)),
    ]);
    if (!this.element.isConnected) return;
    this.paintWash(image);
    this.shownFor = 0;
    this.element.classList.add('shown');
    this.frameId = requestAnimationFrame(this.frame);
    await nextFrame();
    await nextFrame();
  }

  private paintWash(image: HTMLImageElement): void {
    this.wash.width = image.naturalWidth;
    this.wash.height = image.naturalHeight;
    const context = this.wash.getContext('2d');
    if (!context) return;
    context.drawImage(image, 0, 0);
    context.globalCompositeOperation = 'color';
    context.globalAlpha = SHRINE_LOADER.tint;
    context.fillStyle = `rgb(${this.tint})`;
    context.fillRect(0, 0, this.wash.width, this.wash.height);
  }

  private readonly frame = (timestamp: number): void => {
    const passed = this.last === 0 ? 0 : (timestamp - this.last) / 1000;
    const delta = Math.min(ShrineLoader.MAX_DELTA, passed);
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
