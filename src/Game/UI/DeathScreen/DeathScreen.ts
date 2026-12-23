import './deathScreen.scss';
import * as THREE from 'three';
import { DEATH_SCREEN } from '../../../Config/deathScreen';
import { elementFromTemplate, templatePart } from '../../Utils/template';
import template from './deathScreen.html?raw';

export default class DeathScreen {
  private readonly element: HTMLElement;
  private readonly title: HTMLElement;
  private readonly noise: SVGFETurbulenceElement;
  private readonly warp: SVGFEDisplacementMapElement;
  private readonly blur: SVGFEGaussianBlurElement;
  private readonly reducedMotion: MediaQueryList;
  private fontSize: number; // px

  public constructor() {
    this.element = elementFromTemplate(template, 'DeathScreen');
    this.title = this.part('.death-screen-title', HTMLElement);
    this.noise = this.part('feTurbulence', SVGFETurbulenceElement);
    this.warp = this.part('feDisplacementMap', SVGFEDisplacementMapElement);
    this.blur = this.part('feGaussianBlur', SVGFEGaussianBlurElement);
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.fontSize = 0;
    this.title.textContent = DEATH_SCREEN.title;
    document.body.appendChild(this.element);
  }

  public update(downTime: number | null): void {
    const isShown = downTime !== null && downTime >= DEATH_SCREEN.gatherAt;
    if (this.element.hidden === isShown) {
      this.element.hidden = !isShown;
      if (isShown) this.measure();
    }
    if (isShown) this.draw(downTime);
  }

  public destroy(): void {
    this.element.remove();
  }

  private measure(): void {
    this.fontSize = Number.parseFloat(getComputedStyle(this.title).fontSize);
    this.noise.setAttribute(
      'baseFrequency',
      String(DEATH_SCREEN.noiseScale / this.fontSize),
    );
  }

  private draw(downTime: number): void {
    const { clamp, smoothstep, smootherstep } = THREE.MathUtils;
    const config = DEATH_SCREEN;
    const gathered = clamp(
      (downTime - config.gatherAt) / config.gatherTime,
      0,
      1,
    );
    const scattered = smoothstep(
      downTime,
      config.scatterAt,
      config.scatterAt + config.scatterTime,
    );
    const loose = 1 - smootherstep(gathered, 0, 1);
    const motion = this.reducedMotion.matches ? 0 : 1;
    const vapour = Math.max(loose, scattered * config.scatterShare) * motion;
    const stretch = loose * config.stretch * motion;
    const rise = scattered * config.rise * motion;

    this.title.style.opacity = String(
      smoothstep(gathered, 0, config.appearShare) * (1 - scattered),
    );
    this.title.style.transform = `translateY(${String(-rise)}em) scaleX(${String(1 + stretch)})`;
    this.warp.setAttribute(
      'scale',
      String(vapour * config.warp * this.fontSize),
    );
    this.blur.setAttribute(
      'stdDeviation',
      String(vapour * config.blur * this.fontSize),
    );
  }

  private part<Kind extends Element>(
    selector: string,
    kind: abstract new () => Kind,
  ): Kind {
    return templatePart(this.element, selector, kind, 'DeathScreen');
  }
}
