import './mainLoader.scss';
import { LOADER, MAIN_LOADER } from '../../../Config/loader';
import type { LoaderEvents } from '../../../Types/loader';
import type { Season } from '../../../Types/seasons';
import EventEmitter from '../../Core/EventEmitter';
import { linkIcons, setIcon } from '../../Utils/icons';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import LoaderBar from '../LoaderBar/LoaderBar';
import LoaderScene from '../LoaderScene/LoaderScene';
import LoaderTips from '../LoaderTips/LoaderTips';
import template from './mainLoader.html?raw';

export default class MainLoader {
  private static readonly FONTS = ['100px Remnant', '500 16px "M PLUS 1p"'];
  private static readonly LEAVE = 800; // ms, the fade in mainLoader.scss
  private static readonly MAX_DELTA = 0.1; // so one long freeze does not use up the wait

  private readonly element: HTMLElement;
  private readonly sound: HTMLButtonElement;
  private readonly soundIcon: SVGUseElement;
  private readonly soundLabel: HTMLElement;
  private readonly scene: LoaderScene;
  private readonly bar: LoaderBar;
  private readonly tips: LoaderTips;
  private frameId: number;
  private last: number; // ms, 0 before the first frame
  private progressValue: number;
  private isShown: boolean; // art and fonts are ready and fading in
  private readyIn: number; // time left before the prompt, -1 until the bar is full
  private isReady: boolean;
  private hasBegun: boolean;
  private isLeaving: boolean;
  private leaveTimer: number;
  private calmFrames: number; // in a row since the player began
  private waited: number;
  private onGone: (() => void) | null;
  private isMuted: boolean;

  public readonly events: EventEmitter<LoaderEvents>;

  public constructor(season: Season, isMuted: boolean) {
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
    this.scene = new LoaderScene(season);
    this.bar = new LoaderBar();
    this.tips = new LoaderTips(
      MAIN_LOADER.tips,
      Math.floor(Math.random() * MAIN_LOADER.tips.length),
    );
    this.element.prepend(this.scene.element);
    this.element.append(this.bar.element, this.tips.element);
    this.frameId = 0;
    this.last = 0;
    this.progressValue = 0;
    this.isShown = false;
    this.readyIn = -1;
    this.isReady = false;
    this.hasBegun = false;
    this.isLeaving = false;
    this.leaveTimer = 0;
    this.calmFrames = 0;
    this.waited = 0;
    this.onGone = null;
    this.isMuted = isMuted;
    this.showSound();
    this.events = new EventEmitter();
    document.body.appendChild(this.element);
    window.addEventListener('keydown', this.onKey, true);
    this.load().catch(console.error);
  }

  public get season(): Season {
    return this.scene.season;
  }

  public set season(season: Season) {
    this.scene.show(season).catch(console.error);
  }

  public set progress(progress: number) {
    this.progressValue = Math.min(1, Math.max(0, progress));
  }

  public close(): Promise<void> {
    return new Promise((resolve) => {
      this.onGone = resolve;
      this.isLeaving = true;
      if (!this.isShown) this.destroy();
    });
  }

  public destroy(): void {
    window.clearTimeout(this.leaveTimer);
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('keydown', this.onKey, true);
    window.removeEventListener('pointerdown', this.onPointer);
    this.sound.removeEventListener('click', this.onSound);
    this.events.destroy();
    this.element.remove();
    this.onGone?.();
    this.onGone = null;
  }

  private async load(): Promise<void> {
    await Promise.all([
      this.scene.show(this.scene.season),
      ...MainLoader.FONTS.map((font) => document.fonts.load(font)),
    ]);
    if (this.isLeaving || !this.element.isConnected) return;
    this.isShown = true;
    this.element.classList.add('shown');
    this.frameId = requestAnimationFrame(this.frame);
  }

  private showPrompt(): void {
    this.isReady = true;
    this.bar.hide();
    this.element.classList.add('ready');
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

  private leaveWhenCalm(delta: number): void {
    const { frame, frames, longest } = LOADER.calm;
    this.waited += Math.min(MainLoader.MAX_DELTA, delta);
    this.calmFrames = delta < frame ? this.calmFrames + 1 : 0;
    if (this.calmFrames < frames && this.waited < longest) return;
    cancelAnimationFrame(this.frameId);
    window.removeEventListener('keydown', this.onKey, true);
    this.element.classList.add('leaving');
    this.leaveTimer = window.setTimeout(() => {
      this.destroy();
    }, MainLoader.LEAVE);
  }

  private readonly frame = (timestamp: number): void => {
    this.frameId = requestAnimationFrame(this.frame);
    const delta = this.last === 0 ? 0 : (timestamp - this.last) / 1000;
    this.last = timestamp;
    this.tips.update(delta);
    this.updateProgress(delta);
    if (this.isLeaving) this.leaveWhenCalm(delta);
  };

  private updateProgress(delta: number): void {
    if (!this.isShown || this.isReady) return;
    this.bar.progress = this.progressValue;
    if (this.progressValue < 1) return;
    if (this.readyIn < 0) this.readyIn = LOADER.readyDelay;
    this.readyIn -= delta;
    if (this.readyIn <= 0) this.showPrompt();
  }

  private readonly onKey = (event: KeyboardEvent): void => {
    if (this.hasBegun) event.stopImmediatePropagation();
    if (!this.isReady || this.hasBegun) return;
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
