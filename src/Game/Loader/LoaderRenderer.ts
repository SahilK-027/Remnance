import * as THREE from 'three';
import { LOADER } from '../../Config/loader';
import type { LoaderQualityConfig } from '../../Types/loader';
import { isDebugMode } from '../Utils/debugMode';

export default class LoaderRenderer {
  private ratio: number;
  private windowStart: number; // ms, 0 while no window runs
  private windowFrames: number;

  public readonly instance: THREE.WebGLRenderer;

  public constructor(canvas: HTMLCanvasElement, quality: LoaderQualityConfig) {
    this.instance = new THREE.WebGLRenderer({
      canvas,
      antialias: quality.msaa,
      powerPreference: 'high-performance',
    });
    this.instance.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.instance.debug.checkShaderErrors = isDebugMode();
    this.ratio = Math.min(window.devicePixelRatio, quality.maxDpr);
    this.windowStart = 0;
    this.windowFrames = 0;
    this.instance.setPixelRatio(this.ratio);
  }

  public get pixelRatio(): number {
    return this.ratio;
  }

  public update(timestamp: number): boolean {
    const { min, windowMs, gapMs, step, floor } = LOADER.fps;
    if (this.windowStart === 0 || timestamp - this.windowStart > gapMs) {
      this.windowStart = timestamp;
      this.windowFrames = 0;
      return false;
    }
    this.windowFrames++;
    const elapsed = timestamp - this.windowStart;
    if (elapsed < windowMs) return false;
    const fps = (this.windowFrames / elapsed) * 1000;
    this.windowStart = timestamp;
    this.windowFrames = 0;
    if (fps >= min || this.ratio <= floor) return false;
    this.ratio = Math.max(floor, this.ratio - step);
    this.instance.setPixelRatio(this.ratio);
    this.resize(window.innerWidth, window.innerHeight);
    return true;
  }

  public resize(width: number, height: number): void {
    this.instance.setSize(width, height, false);
  }

  public destroy(): void {
    this.instance.setAnimationLoop(null);
    this.instance.dispose();
    this.instance.forceContextLoss();
  }
}
