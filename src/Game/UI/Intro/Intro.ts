import './intro.scss';
import * as THREE from 'three';
import { INTRO } from '../../../Config/intro';
import type { IntroEvents, IntroScene, TimedScene } from '../../../Types/intro';
import EventEmitter from '../../Core/EventEmitter';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import IntroArt from './IntroArt';
import IntroPalette from './IntroPalette';
import IntroScenes from './IntroScenes';
import IntroSky from './IntroSky';
import IntroTimeline from './IntroTimeline';
import IntroWeather from './IntroWeather';
import template from './intro.html?raw';

export default class Intro {
  private static readonly MAX_DELTA = 0.05;
  private static readonly CLOCK_LEAD = 0.25; // time the picture may run ahead of the track's last tick
  private static readonly LINE_HOLD = 0.25;
  private static readonly CREEP_RATE = 6;
  private static readonly REMOVE_AFTER = 2300;

  private readonly element: HTMLElement;
  private readonly sky: IntroSky;
  private readonly mist: IntroSky;
  private readonly weather: IntroWeather;
  private readonly art: IntroArt;
  private readonly scenes: IntroScenes;
  private readonly timeline: IntroTimeline;
  private readonly palette: IntroPalette;
  private readonly line: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly controls: HTMLElement;
  private readonly volume: HTMLElement;
  private readonly track: HTMLAudioElement;
  private readonly gain: GainNode;
  private sceneIndex: number;
  private sceneRoot: SVGGElement | null;
  private lineIndex: number;
  private startedAt: number;
  private time: number; // never steps back, even when an audio tick is late
  private lastFrame: number;
  private lastTrackTime: number;
  private trackTickAt: number;
  private isAudioClock: boolean;
  private isStarted: boolean;
  private isFinished: boolean;
  private isMuted: boolean;
  private isAway: boolean;
  private awayAt: number;
  private arrivedAt: number; // in the story, Infinity until the island shows
  private frame: number;

  public readonly events: EventEmitter<IntroEvents>;

  public constructor(
    context: AudioContext,
    output: AudioNode,
    hasArrival: boolean,
  ) {
    this.element = elementFromTemplate(template, 'Intro');
    this.sky = new IntroSky(this.part('.intro-sky', HTMLCanvasElement), false);
    this.mist = new IntroSky(this.part('.intro-mist', HTMLCanvasElement), true);
    this.weather = new IntroWeather(
      this.part('.intro-weather', HTMLCanvasElement),
    );
    this.art = new IntroArt(this.part('.intro-art', SVGSVGElement));
    this.scenes = new IntroScenes();
    this.timeline = new IntroTimeline(hasArrival);
    this.palette = new IntroPalette(INTRO.scenes[0] ?? Intro.missing());
    this.line = this.part('.intro-line', HTMLElement);
    this.progress = this.part('.intro-progress', HTMLElement);
    this.controls = this.part('.intro-controls', HTMLElement);
    this.volume = this.part('.intro-volume', HTMLElement);
    this.track = new Audio(INTRO.soundtrack);
    this.track.preload = 'auto';
    this.gain = context.createGain();
    this.gain.gain.value = INTRO.volume;
    this.sceneIndex = -1;
    this.sceneRoot = null;
    this.lineIndex = -1;
    this.startedAt = 0;
    this.time = 0;
    this.lastFrame = 0;
    this.lastTrackTime = -1;
    this.trackTickAt = 0;
    this.isAudioClock = false;
    this.isStarted = false;
    this.isFinished = false;
    this.isMuted = false;
    this.isAway = false;
    this.awayAt = 0;
    this.arrivedAt = Infinity;
    this.frame = 0;
    this.events = new EventEmitter();
    this.setSound(context, output);
    this.setControls();
    this.art.preload(INTRO.scenes).catch(console.error);
  }

  public get arrivalTime(): number {
    return Math.max(0, this.time - this.arrivedAt);
  }

  public play(): void {
    document.body.appendChild(this.element);
    document.body.classList.add('title-open', 'intro-open');
    window.addEventListener('keydown', this.onKey, true);
    this.track.addEventListener('playing', () => {
      this.begin(true);
    });
    this.track.addEventListener(
      'error',
      () => {
        this.begin(false);
      },
      {
        once: true,
      },
    );
    this.playTrack();
    window.setTimeout(() => {
      this.begin(false);
    }, INTRO.startTimeout * 1000);
    this.lastFrame = performance.now() / 1000;
    this.frame = requestAnimationFrame(this.update);
  }

  public jumpToArrival(): void {
    const island = this.timeline.scenes.find(({ scene }) => scene === null);
    const ahead = (island?.start ?? 0) - this.time;
    if (!this.isStarted || this.isFinished || ahead <= 0) return;
    if (this.isAudioClock) this.track.currentTime += ahead;
    else this.startedAt -= ahead;
  }

  public setAway(away: boolean): void {
    if (away === this.isAway || this.isFinished) return;
    this.isAway = away;
    const now = performance.now() / 1000;
    if (away) {
      this.awayAt = now;
      this.track.pause();
      return;
    }
    this.startedAt += now - this.awayAt;
    this.trackTickAt = now;
    if (this.isStarted && !this.isAudioClock) return;
    this.playTrack();
  }

  private static missing(): never {
    throw new Error('Intro has no scenes');
  }

  private static toggleFullscreen(): void {
    if (document.fullscreenElement)
      document.exitFullscreen().catch(console.error);
    else document.documentElement.requestFullscreen().catch(console.error);
  }

  private part<Kind extends Element>(
    selector: string,
    kind: abstract new () => Kind,
  ): Kind {
    return templatePart(this.element, selector, kind, 'Intro');
  }

  private setSound(context: AudioContext, output: AudioNode): void {
    context.createMediaElementSource(this.track).connect(this.gain);
    this.gain.connect(output);
  }

  private setControls(): void {
    this.part('.intro-skip', HTMLElement).addEventListener(
      'click',
      this.finish,
    );
    this.volume.addEventListener('click', this.toggleMute);
    this.part('.intro-fullscreen', HTMLElement).addEventListener(
      'click',
      () => {
        Intro.toggleFullscreen();
      },
    );
    this.element.addEventListener('mousedown', (event) => {
      event.stopPropagation();
    });
  }

  private playTrack(): void {
    this.track
      .play()
      .catch(() => {
        this.begin(false);
      })
      .finally(this.showVolume);
  }

  private begin(withAudio: boolean): void {
    if (this.isStarted || this.isFinished || this.isAway) return;
    this.isAudioClock = withAudio;
    this.isStarted = true;
    this.startedAt = performance.now() / 1000;
    this.events.emit('started');
  }

  private clock(now: number): number {
    if (!this.isAudioClock)
      return (this.isAway ? this.awayAt : now) - this.startedAt;
    const trackTime = this.track.currentTime;
    if (trackTime !== this.lastTrackTime) {
      this.lastTrackTime = trackTime;
      this.trackTickAt = now;
    }
    const lead = this.track.paused
      ? 0
      : Math.min(Intro.CLOCK_LEAD, now - this.trackTickAt);
    return trackTime + lead;
  }

  private readonly update = (milliseconds: number): void => {
    const now = milliseconds / 1000;
    const delta = Math.min(Intro.MAX_DELTA, now - this.lastFrame);
    this.lastFrame = now;
    this.time = this.isStarted ? Math.max(this.time, this.clock(now)) : 0;
    const time = this.time;
    if (this.isStarted && !this.isFinished) this.playScene(time, now);
    if (this.arrivalTime < INTRO.paletteFade) this.draw(time, now, delta);
    this.frame = requestAnimationFrame(this.update);
  };

  private draw(time: number, now: number, delta: number): void {
    this.blend(time, now, delta);
    const sky = this.palette.current;
    this.sky.draw(sky, now);
    this.mist.draw(sky, now);
    this.weather.update(delta, now, IntroArt.css(sky.glow));
  }

  private playScene(time: number, now: number): void {
    const index = this.timeline.sceneAt(time);
    const timed = this.timeline.scenes[index];
    if (!timed) {
      this.finish();
      return;
    }
    if (index !== this.sceneIndex) this.enter(index, timed, now);
    const local = time - timed.start;
    if (this.sceneRoot && timed.scene) {
      this.art.move(this.sceneRoot, timed.scene, local, timed.duration);
      this.scenes.update(index, local, this.sceneRoot, timed.lines);
    }
    const spoken = timed.lines.findIndex(
      (line) =>
        local >= line.start &&
        local < line.start + line.length + Intro.LINE_HOLD,
    );
    if (spoken !== this.lineIndex) {
      this.lineIndex = spoken;
      this.showLine(timed.lines[spoken]?.text ?? '');
    }
    this.progress.style.width = `${String((100 * time) / this.timeline.total)}%`;
  }

  private enter(index: number, timed: TimedScene, now: number): void {
    if (this.sceneRoot) this.art.unmount(this.sceneRoot);
    this.sceneIndex = index;
    this.lineIndex = -1;
    this.showLine('');
    if (timed.scene) this.paint(timed.scene, now);
    else this.showIsland(timed.start);
  }

  private paint(scene: IntroScene, now: number): void {
    this.sceneRoot = this.art.mount(scene);
    this.palette.change(now);
    this.weather.set(scene.weather);
  }

  private showIsland(start: number): void {
    this.sceneRoot = null;
    if (Number.isFinite(this.arrivedAt)) return;
    this.arrivedAt = start;
    this.weather.set(null);
    this.element.classList.add('arriving');
    this.events.emit('arriving');
  }

  private blend(time: number, now: number, delta: number): void {
    const index = THREE.MathUtils.clamp(
      this.sceneIndex,
      0,
      this.timeline.scenes.length - 1,
    );
    const timed = this.timeline.scenes[index];
    if (!timed?.scene) return;
    const local = this.isFinished ? 0 : time - timed.start;
    this.palette.update(timed.scene, local, now, INTRO.paletteFade);
    const sky = this.palette.current;
    const creep =
      timed.scene.isCreeping && !this.isFinished && this.sceneIndex >= 0
        ? this.scenes.creepTarget
        : 0;
    sky.creep += (creep - sky.creep) * Math.min(1, delta * Intro.CREEP_RATE);
  }

  private showLine(text: string): void {
    this.line.classList.remove('on');
    if (!text) return;
    this.line.textContent = text;
    this.line.classList.add('on');
  }

  private readonly showVolume = (): void => {
    this.volume.classList.toggle('muted', this.isMuted);
    this.volume.classList.toggle(
      'playing',
      !this.isMuted && !this.track.paused,
    );
  };

  private readonly toggleMute = (): void => {
    this.isMuted = !this.isMuted;
    this.track.muted = this.isMuted;
    this.showVolume();
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.code === 'Space' || event.code === 'Escape') {
      if (this.isStarted) this.finish();
    }
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly finish = (): void => {
    if (this.isFinished) return;
    this.isFinished = true;
    this.events.emit('fading');
    this.showLine('');
    this.controls.style.opacity = '0';
    this.progress.style.opacity = '0';
    this.element.classList.add('out');
    const context = this.gain.context;
    this.gain.gain.setTargetAtTime(0, context.currentTime, INTRO.endFade / 4);
    window.setTimeout(this.destroy, Intro.REMOVE_AFTER);
  };

  private readonly destroy = (): void => {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('keydown', this.onKey, true);
    document.body.classList.remove('intro-open', 'title-open');
    this.track.pause();
    this.track.removeAttribute('src');
    this.track.load();
    this.gain.disconnect();
    this.sky.destroy();
    this.mist.destroy();
    this.element.remove();
    this.events.emit('finished');
  };
}
