import './shrineLoader.scss';
import { SHRINE_LOADER, SHRINE_LOADERS } from '../../../Config/loader';
import type { LoaderFrame, LoaderQualityConfig } from '../../../Types/loader';
import type { ShrineHallName } from '../../../Types/shrines';
import type Assets from '../../Core/Assets';
import LoaderLoop from '../../Loader/LoaderLoop';
import ShrineLoaderScene from '../../Loader/ShrineLoaderScene';
import { elementFromTemplate } from '../../Utils/template';
import LoaderBar from '../LoaderBar/LoaderBar';
import LoaderTips from '../LoaderTips/LoaderTips';
import template from './shrineLoader.html?raw';

export default class ShrineLoader {
  private static readonly FONTS = ['100px Remnant', '600 16px "Fira Sans"'];

  private readonly element: HTMLElement;
  private readonly loop: LoaderLoop;
  private readonly bar: LoaderBar;
  private readonly tips: LoaderTips;
  private scene: ShrineLoaderScene | null;
  private shownFor: number; // s since the reveal, -1 before it
  private leftIn: number; // s left of the fade away, -1 while showing
  private onShown: (() => void) | null; // waiting close, run once minShown has passed
  private onLeft: (() => void) | null; // waiting close, run once faded away

  public constructor(
    assets: Assets,
    quality: LoaderQualityConfig,
    name: ShrineHallName,
  ) {
    const entry = SHRINE_LOADERS[name];
    this.element = elementFromTemplate(template, 'ShrineLoader');
    const canvas = this.element.querySelector('.shrine-loader-canvas');
    const trial = this.element.querySelector('.shrine-loader-trial');
    if (!(canvas instanceof HTMLCanvasElement) || !trial) {
      throw new Error('ShrineLoader template is missing parts');
    }
    trial.textContent = entry.trial;
    this.element.style.setProperty('--tint', entry.tint.join(','));
    this.bar = new LoaderBar();
    this.tips = new LoaderTips(entry.tips, 0);
    this.element.append(this.bar.element, this.tips.element);
    this.scene = null;
    this.shownFor = -1;
    this.leftIn = -1;
    this.onShown = null;
    this.onLeft = null;
    this.loop = new LoaderLoop(canvas, quality, this.frame, this.resize);
    document.body.appendChild(this.element);
    this.load(assets, name, quality).catch(console.error);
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
      if (!this.scene) {
        this.destroy();
        resolve();
      } else if (this.shownFor >= SHRINE_LOADER.minShown) leave();
      else this.onShown = leave;
    });
  }

  public destroy(): void {
    this.scene?.destroy();
    this.scene = null;
    this.loop.destroy();
    this.element.remove();
  }

  private async load(
    assets: Assets,
    name: ShrineHallName,
    quality: LoaderQualityConfig,
  ): Promise<void> {
    await Promise.all([
      assets.load(['shrineLoaderWatercolor', 'remnantFont']),
      ...ShrineLoader.FONTS.map((font) => document.fonts.load(font)),
    ]);
    if (!this.element.isConnected) return;
    this.scene = new ShrineLoaderScene(
      assets.get('shrineLoaderWatercolor'),
      assets.get('remnantFont'),
      SHRINE_LOADERS[name],
      quality,
    );
    this.loop.start();
    this.shownFor = 0;
    this.element.classList.add('shown');
  }

  private readonly frame = (frame: LoaderFrame): void => {
    const { scene } = this;
    if (!scene) return;
    this.tips.update(frame.delta);
    this.shownFor += frame.delta;
    if (this.onShown && this.shownFor >= SHRINE_LOADER.minShown) {
      const leave = this.onShown;
      this.onShown = null;
      leave();
    }
    if (this.leftIn >= 0) {
      this.leftIn -= frame.delta;
      if (this.leftIn <= 0) {
        const done = this.onLeft;
        this.destroy();
        done?.();
        return;
      }
    }
    scene.update(frame.time, this.shownFor, this.loop.pointer, frame.dpr);
    this.loop.render(scene.scene, scene.camera);
  };

  private readonly resize = (width: number, height: number): void => {
    this.scene?.resize(width, height);
  };
}
