import './mainLoader.scss';
import { MAIN_LOADER_ASSETS } from '../../../Config/assets';
import { LOADER, MAIN_LOADER } from '../../../Config/loader';
import type {
  LoaderEvents,
  LoaderFrame,
  LoaderQualityConfig,
} from '../../../Types/loader';
import type { Season } from '../../../Types/seasons';
import type Assets from '../../Core/Assets';
import EventEmitter from '../../Core/EventEmitter';
import LoaderLoop from '../../Loader/LoaderLoop';
import MainLoaderScene from '../../Loader/MainLoaderScene';
import { linkIcons, setIcon } from '../../Utils/icons';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import LoaderBar from '../LoaderBar/LoaderBar';
import LoaderTips from '../LoaderTips/LoaderTips';
import template from './mainLoader.html?raw';

export default class MainLoader {
  private static readonly FONTS = ['100px Remnant', '500 16px "Fira Sans"'];
  private static readonly LEAVE = 0.8; // s the screen takes to fade away

  private readonly element: HTMLElement;
  private readonly sound: HTMLButtonElement;
  private readonly soundIcon: SVGUseElement;
  private readonly soundLabel: HTMLElement;
  private readonly loop: LoaderLoop;
  private readonly bar: LoaderBar;
  private readonly tips: LoaderTips;
  private readonly startSeason: Season;
  private scene: MainLoaderScene | null;
  private progressValue: number; // 0 to 1, from the game's own loading
  private isShown: boolean; // art, fonts and title are ready and fading in
  private readyIn: number; // s left before the prompt, -1 until the bar is full
  private isReady: boolean;
  private hasBegun: boolean;
  private leftIn: number; // s left of the fade away, -1 while showing
  private isMuted: boolean;

  public readonly events: EventEmitter<LoaderEvents>;

  public constructor(
    assets: Assets,
    quality: LoaderQualityConfig,
    season: Season,
    isMuted: boolean,
  ) {
    this.element = elementFromTemplate(template, 'MainLoader');
    linkIcons(this.element);
    this.sound = templatePart(
      this.element,
      '.main-loader-sound',
      HTMLButtonElement,
      'MainLoader',
    );
    this.soundIcon = templatePart(
      this.element,
      '.main-loader-sound-icon',
      SVGUseElement,
      'MainLoader',
    );
    this.soundLabel = templatePart(
      this.element,
      '.main-loader-sound-label',
      HTMLElement,
      'MainLoader',
    );
    const canvas = this.element.querySelector('.main-loader-canvas');
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error('MainLoader template has no canvas');
    }
    this.bar = new LoaderBar();
    this.tips = new LoaderTips(
      MAIN_LOADER.tips,
      Math.floor(Math.random() * MAIN_LOADER.tips.length),
    );
    this.element.append(this.bar.element, this.tips.element);
    this.startSeason = season;
    this.scene = null;
    this.progressValue = 0;
    this.isShown = false;
    this.readyIn = -1;
    this.isReady = false;
    this.hasBegun = false;
    this.leftIn = -1;
    this.isMuted = isMuted;
    this.showSound();
    this.events = new EventEmitter();
    this.loop = new LoaderLoop(canvas, quality, this.frame, this.resize);
    document.body.appendChild(this.element);
    this.load(assets, quality).catch(console.error);
  }

  public get season(): Season {
    return this.scene?.season.season ?? this.startSeason;
  }

  public set season(season: Season) {
    if (this.scene) this.scene.season.season = season;
  }

  public set progress(progress: number) {
    this.progressValue = Math.min(1, Math.max(0, progress));
  }

  public close(): void {
    if (this.leftIn >= 0) return;
    if (!this.scene) {
      this.destroy();
      return;
    }
    this.leftIn = MainLoader.LEAVE;
    this.element.classList.add('leaving');
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('pointerdown', this.onPointer);
    this.sound.removeEventListener('click', this.onSound);
    this.scene?.destroy();
    this.loop.destroy();
    this.events.destroy();
    this.element.remove();
  }

  private async load(
    assets: Assets,
    quality: LoaderQualityConfig,
  ): Promise<void> {
    await Promise.all([
      assets.load(MAIN_LOADER_ASSETS),
      ...MainLoader.FONTS.map((font) => document.fonts.load(font)),
    ]);
    if (this.leftIn >= 0 || !this.element.isConnected) return;
    this.scene = new MainLoaderScene(
      {
        plate: assets.get('loaderPlate'),
        foliageLeft: assets.get('loaderFoliageLeft'),
        foliageRight: assets.get('loaderFoliageRight'),
        leaves: assets.get('loaderLeaves'),
        noise: assets.get('loaderNoise'),
        wing: assets.get('loaderBird'),
        font: assets.get('remnantFont'),
      },
      quality,
      this.startSeason,
      this.loop.renderer.pixelRatio,
    );
    this.loop.start();
    this.isShown = true;
    this.element.classList.add('shown');
  }

  private showPrompt(): void {
    this.isReady = true;
    this.bar.hide();
    this.element.classList.add('ready');
    window.addEventListener('keydown', this.onKey, true);
    window.addEventListener('pointerdown', this.onPointer);
    this.sound.addEventListener('click', this.onSound);
  }

  private showSound(): void {
    const { soundLabels } = MAIN_LOADER;
    this.sound.classList.toggle('off', this.isMuted);
    this.sound.setAttribute('aria-pressed', String(!this.isMuted));
    this.soundLabel.textContent = this.isMuted
      ? soundLabels.off
      : soundLabels.on;
    setIcon(this.soundIcon, this.isMuted ? 'speaker-off' : 'speaker');
  }

  private begin(): void {
    if (this.hasBegun) return;
    this.hasBegun = true;
    this.events.emit('begin');
  }

  private readonly frame = (frame: LoaderFrame): void => {
    const { scene } = this;
    this.tips.update(frame.delta);
    if (this.leftIn >= 0) {
      this.leftIn -= frame.delta;
      if (this.leftIn <= 0) {
        this.destroy();
        return;
      }
    }
    if (!scene) return;
    if (frame.hasNewDpr) scene.pixelRatio = frame.dpr;
    if (!this.loop.still) this.loop.pointer.update(MAIN_LOADER.parallax.follow);
    scene.update(frame.time, this.loop.pointer);
    this.updateProgress(frame.delta);
    this.loop.render(scene.scene, scene.camera);
  };

  private updateProgress(delta: number): void {
    if (!this.isShown || this.isReady) return;
    this.bar.progress = this.progressValue;
    if (this.progressValue < 1) return;
    if (this.readyIn < 0) this.readyIn = LOADER.readyDelay;
    this.readyIn -= delta;
    if (this.readyIn <= 0) this.showPrompt();
  }

  private readonly resize = (width: number, height: number): void => {
    this.scene?.resize(width, height);
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if ((event.key !== 'Enter' && event.key !== ' ') || event.repeat) return;
    if (event.target === this.sound) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    this.begin();
  };

  private readonly onPointer = (event: PointerEvent): void => {
    if (event.target instanceof Node && this.sound.contains(event.target))
      return;
    this.begin();
  };

  private readonly onSound = (): void => {
    this.isMuted = !this.isMuted;
    this.showSound();
    this.events.emit('sound', this.isMuted);
  };
}
