import { BloomEffect, KernelSize } from 'postprocessing';
import type * as THREE from 'three';
import type { BloomParams } from '../../Types/postFx';

export default class SunBloomEffect extends BloomEffect {
  public active: boolean; // false skips the bloom passes while the sun is off screen

  public constructor(params: BloomParams) {
    super({
      mipmapBlur: true,
      levels: 2,
      kernelSize: KernelSize.VERY_SMALL,
      luminanceThreshold: params.threshold,
      luminanceSmoothing: params.smoothing,
      intensity: params.intensity,
      radius: params.radius,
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
