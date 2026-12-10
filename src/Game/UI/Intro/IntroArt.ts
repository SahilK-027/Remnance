import * as THREE from 'three';
import type { IntroPalette, IntroScene } from '../../../Types/intro';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const MAP_COLORS: readonly (readonly [string, string, string])[] = [
  ['.board', 'fill', '#1c1308'],
  ['.sea', 'fill', '#22180c'],
  ['.land', 'fill', '#3a2814'],
  ['.gold', 'stroke', '#c8a055'],
  ['.goldf', 'fill', '#c8a055'],
  ['.contour', 'stroke', '#8a5618'],
  ['.river', 'stroke', '#4f8a96'],
  ['.riverf', 'fill', '#4f8a96'],
  ['.cl', 'fill', '#0d0904'],
  ['.veil', 'opacity', '0.8'],
  ['.blue', 'fill', '#5aa6e6'],
  ['.blue', 'opacity', '0'],
  ['.wipe', 'stroke', '#f2d899'],
  ['.shr', 'fill', '#c8a055'],
  ['.shr', 'opacity', '0.4'],
  ['.shr .hole', 'fill', '#1c1308'],
  ['.shr.b', 'filter', 'drop-shadow(0 0 6px #7cc2ff)'],
  ['.rname', 'fill', '#f2d899'],
  ['.rname', 'font', '34px Remnant'],
  ['.rname', 'letter-spacing', '0.3em'],
  ['.rname', 'opacity', '0'],
];
const WHITE = new THREE.Color(1, 1, 1);
const ROPE = new THREE.Color(0.55, 0.42, 0.26);

export default class IntroArt {
  private static readonly REMOVE_AFTER = 2000; // ms, the old scene's fade
  private static readonly PUSH_IN = 0.04; // scale gained by the nearest layer

  private readonly host: SVGSVGElement;
  private readonly files: Map<string, string>;

  public constructor(host: SVGSVGElement) {
    this.host = host;
    this.files = new Map();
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
        this.files.set(scene.art, await response.text());
      }),
    ).then(() => undefined);
  }

  public mount(scene: IntroScene): SVGGElement {
    const root = document.createElementNS(SVG_NAMESPACE, 'g');
    root.setAttribute('class', 'scene');
    root.style.opacity = '0';
    const parsed = new DOMParser().parseFromString(
      this.files.get(scene.art) ?? '<svg/>',
      'image/svg+xml',
    );
    for (const child of [...parsed.documentElement.children]) {
      root.appendChild(document.importNode(child, true));
    }
    this.paint(root, scene);
    this.host.appendChild(root);
    requestAnimationFrame(() => {
      root.style.opacity = '1';
    });
    return root;
  }

  public unmount(root: SVGGElement): void {
    root.style.opacity = '0';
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
    const progress = THREE.MathUtils.smoothstep(time / length, 0, 1);
    for (const layer of root.querySelectorAll<SVGGElement>('.layer')) {
      const depth = Number(layer.dataset.depth ?? 0);
      const scale = 1 + depth * IntroArt.PUSH_IN * progress;
      const x = 800 - progress * scene.pan * (0.15 + depth);
      layer.setAttribute(
        'transform',
        `translate(${String(x)} 450) scale(${String(scale)}) translate(-800 -450)`,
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
      flock.querySelectorAll('use').forEach((bird, index) => {
        bird.setAttribute(
          'transform',
          `translate(0 ${String(Math.sin(time * 9 + index * 1.7) * 2)})`,
        );
      });
    }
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
