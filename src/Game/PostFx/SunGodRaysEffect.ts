import { BlendFunction, GodRaysEffect, KernelSize } from 'postprocessing';
import * as THREE from 'three';
import type { GodRaysSettings } from '../../Types/postFx';
import type Sun from '../World/Sky/Sun';

export default class SunGodRaysEffect extends GodRaysEffect {
  private readonly sun: Sun;
  private readonly diskColor: THREE.Color; // mesh colour on screen, restored after the light mask

  public active: boolean; // false skips the ray passes while the sun is off screen

  public constructor(
    camera: THREE.Camera,
    sun: Sun,
    settings: GodRaysSettings,
  ) {
    super(camera, sun.mesh, {
      blendFunction: BlendFunction.SCREEN,
      samples: 60,
      density: settings.density,
      decay: settings.decay,
      weight: settings.weight,
      exposure: settings.exposure,
      clampMax: settings.clampMax,
      kernelSize: KernelSize.LARGE,
      blur: settings.blur,
      resolutionScale: settings.resolutionScale,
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
