import * as THREE from 'three';
import { PAINTED_LAKE } from '../../../Config/quality';
import IntroArt from '../Intro/IntroArt';

export default class PaintedLake {
  private static readonly MAX_DELTA = 0.05;

  private readonly art: IntroArt;
  private root: SVGGElement | null;
  private time: number;
  private lastFrame: number;
  private frame: number;
  private isDestroyed: boolean;

  public constructor(host: SVGSVGElement) {
    this.art = new IntroArt(host);
    this.root = null;
    this.time = 0;
    this.lastFrame = 0;
    this.frame = 0;
    this.isDestroyed = false;
  }

  public async show(): Promise<void> {
    const { scene } = PAINTED_LAKE;
    await this.art.preload([scene]);
    if (this.isDestroyed) return;
    this.root = this.art.mount(scene);
    this.lastFrame = performance.now() / 1000;
    this.draw(this.root);
    this.frame = requestAnimationFrame(this.update);
  }

  public destroy(): void {
    this.isDestroyed = true;
    cancelAnimationFrame(this.frame);
  }

  private readonly update = (milliseconds: number): void => {
    const now = milliseconds / 1000;
    const delta = THREE.MathUtils.clamp(
      now - this.lastFrame,
      0,
      PaintedLake.MAX_DELTA,
    );
    this.lastFrame = now;
    this.time += delta;
    if (this.root) this.draw(this.root);
    this.frame = requestAnimationFrame(this.update);
  };

  private draw(root: SVGGElement): void {
    const { time } = this;
    const { sway } = PAINTED_LAKE;
    this.art.sway(root, time, sway.reach, sway.every);
    this.moveBoat(root, time);
    this.moveKoi(root, time);
    this.moveOwl(root, time);
    root
      .querySelectorAll<SVGElement>('.ripples path')
      .forEach((ripple, index) => {
        const x = Math.sin(time * 0.7 + index * 1.4) * 12;
        ripple.setAttribute('transform', `translate(${x.toFixed(1)} 0)`);
      });
  }

  private moveBoat(root: SVGGElement, time: number): void {
    const { boat, paddle } = PAINTED_LAKE;
    const x =
      boat.from +
      ((boat.start - boat.from + time * boat.speed) % (boat.to - boat.from));
    const y = boat.y + Math.sin(time * 1.6) * 3;
    const tilt = Math.sin(time * 1.1) * 1.1;
    root
      .querySelector('#in-boatg')
      ?.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(2)})`,
      );
    const shown = Math.floor(time * paddle.fps) % paddle.frames;
    for (const path of root.querySelectorAll<SVGElement>('.paddlef')) {
      const isShown = Number(path.dataset.i ?? 0) === shown;
      path.style.visibility = isShown ? 'visible' : 'hidden';
    }
  }

  private moveKoi(root: SVGGElement, time: number): void {
    const { every, at, length, spots, across } = PAINTED_LAKE.koi;
    const from = spots[Math.floor(time / every) % spots.length] ?? 0;
    const local = time % every;
    const leap = THREE.MathUtils.clamp((local - at) / length, 0, 1);
    const koi = root.querySelector<SVGElement>('#in-koi');
    if (koi) {
      const x = from + leap * across;
      const y = 700 - Math.sin(leap * Math.PI) * 150;
      koi.setAttribute(
        'transform',
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(-40 + leap * 80).toFixed(1)}) scale(-1 1)`,
      );
      koi.style.opacity = leap > 0 && leap < 1 ? '1' : '0';
    }
    const splash = root.querySelector<SVGElement>('#in-splash');
    if (!splash) return;
    const rise = 1 - Math.abs(local - at - 0.1) * 2.2;
    const fall = 1 - Math.abs(local - at - length) * 2.2;
    const size = Math.max(rise, fall, 0);
    const x = rise > fall ? from : from + across;
    splash.style.opacity = size.toFixed(2);
    splash.setAttribute(
      'transform',
      `translate(${String(x)} 704) scale(${(0.7 + (1 - size) * 0.6).toFixed(2)})`,
    );
  }

  private moveOwl(root: SVGGElement, time: number): void {
    const { every, length } = PAINTED_LAKE.blink;
    const tilt = -6 + Math.sin(time * 0.6) * 5;
    root
      .querySelector('#in-owlb')
      ?.setAttribute('transform', `rotate(${tilt.toFixed(2)} 0 -70)`);
    const open = time % every < length ? 0.1 : 1;
    root
      .querySelector('#in-owleyes')
      ?.setAttribute(
        'transform',
        `translate(0 ${(-136 * (1 - open)).toFixed(1)}) scale(1 ${String(open)})`,
      );
  }
}
