import { BloomEffect, KernelSize } from 'postprocessing';
import type * as THREE from 'three';
import type { BloomSettings } from '../../Types/postFx';

export default class SunBloomEffect extends BloomEffect {
  public active: boolean; // false skips the bloom passes while the sun is off screen

  public constructor(settings: BloomSettings) {
    super({
      mipmapBlur: true,
      levels: 2,
      kernelSize: KernelSize.VERY_SMALL,
      luminanceThreshold: settings.threshold,
      luminanceSmoothing: settings.smoothing,
      intensity: settings.intensity,
      radius: settings.radius,
      resolutionScale: 0.25,
    });
    this.active = true;
  }

  public override update(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
  ): void {
    if (this.active) super.update(renderer, inputBuffer, deltaTime);
  }
}
