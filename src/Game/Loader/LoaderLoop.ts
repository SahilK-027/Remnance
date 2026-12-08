import type * as THREE from 'three';
import type { LoaderFrame, LoaderQualityConfig } from '../../Types/loader';
import LoaderPointer from './LoaderPointer';
import LoaderRenderer from './LoaderRenderer';

export default class LoaderLoop {
  private readonly isStill: boolean; // the player asked for reduced motion
  private readonly onFrame: (frame: LoaderFrame) => void;
  private readonly onResize: (width: number, height: number) => void;
  private last: number; // ms, 0 before the first frame

  public readonly renderer: LoaderRenderer;
  public readonly pointer: LoaderPointer;

  public constructor(
    canvas: HTMLCanvasElement,
    quality: LoaderQualityConfig,
    onFrame: (frame: LoaderFrame) => void,
    onResize: (width: number, height: number) => void,
  ) {
    this.isStill = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    this.onFrame = onFrame;
    this.onResize = onResize;
    this.last = 0;
    this.renderer = new LoaderRenderer(canvas, quality);
    this.pointer = new LoaderPointer();
  }

  public get still(): boolean {
    return this.isStill;
  }

  public start(): void {
    window.addEventListener('resize', this.resize);
    this.resize();
    this.renderer.instance.setAnimationLoop(this.frame);
  }

  public render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.instance.render(scene, camera);
  }

  public destroy(): void {
    window.removeEventListener('resize', this.resize);
    this.pointer.destroy();
    this.renderer.destroy();
  }

  private readonly resize = (): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.resize(width, height);
    this.onResize(width, height);
  };

  private readonly frame = (timestamp: number): void => {
    const hasNewDpr = this.renderer.update(timestamp);
    const delta = this.last === 0 ? 0 : (timestamp - this.last) / 1000;
    this.last = timestamp;
    this.onFrame({
      time: this.isStill ? 0 : timestamp / 1000,
      delta,
      dpr: this.renderer.pixelRatio,
      hasNewDpr,
    });
  };
}
