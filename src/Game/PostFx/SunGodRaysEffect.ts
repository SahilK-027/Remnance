import { BlendFunction, GodRaysEffect, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import type { GodRaysParams } from '../../Types/postFx';
import type Sun from '../World/Sky/Sun';

export default class SunGodRaysEffect extends GodRaysEffect {
  private readonly sun: Sun;
  private readonly diskColor: THREE.Color; // mesh colour on screen, restored after the light mask

  public active: boolean; // false skips the ray passes while the sun is off screen

  public constructor(camera: THREE.Camera, sun: Sun, params: GodRaysParams) {
    super(camera, sun.mesh, {
      blendFunction: BlendFunction.SCREEN,
      samples: 60,
      density: params.density,
      decay: params.decay,
      weight: params.weight,
      exposure: params.exposure,
      clampMax: params.clampMax,
      kernelSize: KernelSize.LARGE,
      blur: params.blur,
      resolutionScale: params.resolutionScale,
    });
    this.sun = sun;
    this.diskColor = new THREE.Color();
    this.active = true;
  }

  public override update(
    renderer: THREE.WebGLRenderer,
    inputBuffer: THREE.WebGLRenderTarget,
    deltaTime?: number,
  ): void {
    if (!this.active) return;
    const material = this.sun.mesh.material;
    this.diskColor.copy(material.color);
    material.color.copy(this.sun.color);
    super.update(renderer, inputBuffer, deltaTime);
    material.color.copy(this.diskColor);
  }
}
