import * as THREE from 'three';
import type { IntroPalette, IntroScene } from '../../../Types/intro';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const MAP_COLORS: readonly (readonly [string, string, string])[] = [
  ['.cl', 'fill', '#efe2d6'],
  ['.veil', 'opacity', '0.55'],
  ['.blue', 'opacity', '0'],
  ['.wipe', 'stroke', '#fff3c8'],
  ['.shr.b', 'opacity', '0.4'],
  ['.shr.b', 'filter', 'drop-shadow(0 0 6px #19b8b4)'],
  ['.rname', 'fill', '#fff3d6'],
  ['.rname', 'font', '34px Remnant'],
  ['.rname', 'letter-spacing', '0.3em'],
  ['.rname', 'opacity', '0'],
];
const WHITE = new THREE.Color(1, 1, 1);
const ROPE = new THREE.Color(0.55, 0.42, 0.26);

export default class IntroArt {
  private static readonly REMOVE_AFTER = 2200; // ms, once the next scene (1.8 s fade in intro.scss) covers it
  private static readonly PUSH_IN = 0.04; // scale gained by the nearest layer
  private static readonly SKY_DEPTH = 0.02;
  private static readonly SKY_DRIFT = 2.2; // scene units per second

  private readonly host: SVGSVGElement;
  private readonly prepared: Map<string, SVGGElement>;

  public constructor(host: SVGSVGElement) {
    this.host = host;
    this.prepared = new Map();
  }

  public static color(hex: string): THREE.Color {
    const value = Number.parseInt(hex.slice(1), 16);
    return new THREE.Color().setRGB(
      ((value >> 16) & 255) / 255,
      ((value >> 8) & 255) / 255,
      (value & 255) / 255,
    );
  }

  public static css(color: THREE.Color): string {
    const channel = (value: number): number => Math.round(value * 255);
    return `rgb(${String(channel(color.r))},${String(channel(color.g))},${String(channel(color.b))})`;
  }

  public preload(scenes: readonly IntroScene[]): Promise<void> {
    return Promise.all(
      scenes.map(async (scene) => {
        const response = await fetch(scene.art);
        this.prepared.set(scene.art, this.build(scene, await response.text()));
      }),
    ).then(() => undefined);
  }

  public mount(scene: IntroScene): SVGGElement {
    const root = this.prepared.get(scene.art) ?? this.build(scene, '<svg/>');
    this.host.appendChild(root);
    requestAnimationFrame(() => {
      root.style.opacity = '1';
      root
        .querySelector<SVGElement>('.backdrop')
        ?.style.setProperty('opacity', '0');
    });
    return root;
  }

  public unmount(root: SVGGElement): void {
    window.setTimeout(() => {
      root.remove();
    }, IntroArt.REMOVE_AFTER);
  }

  public move(
    root: SVGGElement,
    scene: IntroScene,
    time: number,
    length: number,
  ): void {
    if (scene.pan === 0) return;
    const progress = THREE.MathUtils.smoothstep(time / length, 0, 1);
    for (const layer of root.querySelectorAll<SVGGElement>('.layer')) {
      const depth = Number(layer.dataset.depth ?? 0);
      const scale = 1 + depth * IntroArt.PUSH_IN * progress;
      const drift = depth <= IntroArt.SKY_DEPTH ? time * IntroArt.SKY_DRIFT : 0;
      const x = 800 - progress * scene.pan * (0.15 + depth) + drift;
      layer.setAttribute(
        'transform',
        `translate(${String(x)} 450) scale(${String(scale)}) translate(-800 -450)${IntroArt.wind(layer, time, depth)}`,
      );
    }
    for (const flock of root.querySelectorAll<SVGGElement>('.flock')) {
      const speed = Number(flock.dataset.v ?? 0);
      const x = Number(flock.dataset.x ?? 0) + time * speed;
      const y =
        Number(flock.dataset.y ?? 0) - time * 6 + Math.sin(time * 0.8) * 10;
      flock.setAttribute(
        'transform',
        `translate(${String(x)} ${String(y)}) scale(${String(speed < 0 ? -1 : 1)} 1)`,
      );
      flock.querySelectorAll<SVGElement>('.bird').forEach((bird, index) => {
        IntroArt.fly(bird, time, index);
      });
    }
  }

  public sway(
    root: SVGGElement,
    time: number,
    reach: number,
    every: number,
  ): void {
    const drift = Math.sin((time / every) * Math.PI * 2) * reach;
    for (const layer of root.querySelectorAll<SVGGElement>('.layer')) {
      const depth = Number(layer.dataset.depth ?? 0);
      layer.setAttribute(
        'transform',
        `translate(${(drift * (0.15 + depth)).toFixed(2)} 0)${IntroArt.wind(layer, time, depth)}`,
      );
    }
  }

  private static backdrop(scene: IntroScene): SVGElement[] {
    const { top, bottom, fog, fogAmount } = scene.palette;
    const id = `in-sky-${scene.art.replace(/\W/g, '-')}`;
    const ground = IntroArt.color(bottom).lerp(
      IntroArt.color(fog),
      fogAmount * 0.7,
    );
    const gradient = IntroArt.shape('linearGradient', {
      id,
      gradientUnits: 'userSpaceOnUse',
      x1: '0',
      y1: '0',
      x2: '0',
      y2: '900',
    });
    gradient.append(
      IntroArt.shape('stop', { offset: '0', 'stop-color': top }),
      IntroArt.shape('stop', {
        offset: '1',
        'stop-color': IntroArt.css(ground),
      }),
    );
    const sky = IntroArt.shape('rect', {
      class: 'backdrop',
      x: '-800',
      y: '-450',
      width: '3200',
      height: '1800',
      fill: `url(#${id})`,
    });
    return [gradient, sky];
  }

  private static shape(
    name: string,
    attributes: Readonly<Record<string, string>>,
  ): SVGElement {
    const element = document.createElementNS(SVG_NAMESPACE, name);
    for (const [key, value] of Object.entries(attributes))
      element.setAttribute(key, value);
    return element;
  }

  private static wind(layer: SVGGElement, time: number, depth: number): string {
    const strength = Number(layer.dataset.wind ?? 0);
    if (strength === 0) return '';
    const ground = layer.dataset.ground ?? '0';
    const gust =
      Math.sin(time * 0.8 - depth * 5) * 0.65 +
      Math.sin(time * 1.9 - depth * 9) * 0.35;
    return ` translate(0 ${ground}) skewX(${(gust * strength).toFixed(3)}) translate(0 -${ground})`;
  }

  private static fly(bird: SVGElement, time: number, index: number): void {
    const pace = 6.5 + (index % 3) * 0.8;
    const beat = Math.sin(time * pace + index * 1.7);
    const tip = -3 - beat * 8;
    const elbow = -7 - beat * 3.5;
    const x = Number(bird.dataset.x ?? 0);
    const y =
      Number(bird.dataset.y ?? 0) +
      Math.sin(time * 1.3 + index * 1.7) * 4 +
      beat * 1.6;
    const size = 1.2 + (index % 3) * 0.14;
    bird.setAttribute(
      'd',
      `M-18 ${tip.toFixed(1)}Q-9 ${elbow.toFixed(1)} 0 -2Q9 ${elbow.toFixed(1)} 18 ${tip.toFixed(1)}Q9 ${(elbow + 6).toFixed(1)} 0 4Q-9 ${(elbow + 6).toFixed(1)} -18 ${tip.toFixed(1)}Z`,
    );
    bird.setAttribute(
      'transform',
      `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size.toFixed(2)})`,
    );
  }

  private build(scene: IntroScene, drawing: string): SVGGElement {
    const root = document.createElementNS(SVG_NAMESPACE, 'g');
    root.setAttribute('class', 'scene');
    root.style.opacity = '0';
    root.append(...IntroArt.backdrop(scene));
    const parsed = new DOMParser().parseFromString(drawing, 'image/svg+xml');
    for (const child of [...parsed.documentElement.children]) {
      root.appendChild(document.importNode(child, true));
    }
    this.paint(root, scene);
    return root;
  }

  private paint(root: SVGGElement, scene: IntroScene): void {
    const palette = scene.palette;
    const fog = IntroArt.color(palette.fog);
    const ink = IntroArt.color(palette.ink);
    const glow = IntroArt.color(palette.glow);
    for (const layer of root.querySelectorAll<SVGGElement>('.layer')) {
      this.paintLayer(layer, scene, fog, ink);
    }
    const set = (selector: string, property: string, value: string): void => {
      for (const element of root.querySelectorAll<SVGElement>(selector)) {
        element.style.setProperty(property, value);
      }
    };
    const glowCss = IntroArt.css(glow);
    set('.lampglow,.rune,.beam', 'fill', glowCss);
    set('.lampcore', 'fill', IntroArt.css(glow.clone().lerp(WHITE, 0.6)));
    set('.runeline', 'stroke', IntroArt.css(glow.clone().lerp(WHITE, 0.5)));
    set('.eye', 'fill', IntroArt.css(fog));
    set('.bird', 'fill', IntroArt.css(ink));
    set('.lake', 'fill', this.lake(palette, fog, ink));
    for (const [selector, property, value] of MAP_COLORS)
      set(selector, property, value);
    set('.gl', 'fill', glowCss);
    set('.gls', 'stroke', IntroArt.css(glow.clone().lerp(WHITE, 0.35)));
    set('.rope', 'stroke', IntroArt.css(ink.clone().lerp(ROPE, 0.4)));
    set('.cut', 'fill', IntroArt.css(fog));
    set('.cutl', 'stroke', IntroArt.css(fog));
  }

  private paintLayer(
    layer: SVGGElement,
    scene: IntroScene,
    fog: THREE.Color,
    ink: THREE.Color,
  ): void {
    const depth = Number(layer.dataset.depth ?? 0);
    const color = fog.clone().lerp(ink, 0.22 + 0.78 * depth ** 0.8);
    const css = IntroArt.css(color);
    layer.style.fill = css;
    layer.style.color = css;
    const tint = scene.tint
      ? IntroArt.css(color.clone().lerp(IntroArt.color(scene.tint), 0.45))
      : css;
    for (const tinted of layer.querySelectorAll<SVGElement>('.tint')) {
      tinted.style.fill = tint;
    }
  }

  private lake(
    palette: IntroPalette,
    fog: THREE.Color,
    ink: THREE.Color,
  ): string {
    const top = IntroArt.color(palette.top);
    return IntroArt.css(fog.clone().lerp(top, 0.4).lerp(ink, 0.28));
  }
}
