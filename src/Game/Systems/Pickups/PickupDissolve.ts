import * as THREE from 'three';
import { PICKUP_DISSOLVE } from '../../../Config/pickups';
import cut from '../../../Shaders/Patches/PickupDissolve/cut.glsl';
import fragmentPars from '../../../Shaders/Patches/PickupDissolve/fragmentPars.glsl';
import glow from '../../../Shaders/Patches/PickupDissolve/glow.glsl';
import vertex from '../../../Shaders/Patches/PickupDissolve/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/PickupDissolve/vertexPars.glsl';
import type { PickupDissolveUniforms } from '../../../Types/pickups';

export default class PickupDissolve {
  private bottom: number; // world y where the cut starts
  private top: number; // world y where the body is gone
  private elapsed: number; // s, below 0 while idle

  public readonly uniforms: PickupDissolveUniforms;

  public constructor() {
    this.bottom = 0;
    this.top = 0;
    this.elapsed = -1;
    this.uniforms = {
      uDissolveOn: { value: 0 },
      uDissolveCut: { value: 0 },
      uDissolveFlash: { value: 0 },
      uDissolveInstance: { value: -1 },
      uDissolveEdge: { value: new THREE.Color(PICKUP_DISSOLVE.edgeColor) },
      uDissolveShape: {
        value: new THREE.Vector4(
          PICKUP_DISSOLVE.noiseScale,
          PICKUP_DISSOLVE.ragged,
          PICKUP_DISSOLVE.edgeWidth,
          PICKUP_DISSOLVE.edgeGlow,
        ),
      },
    };
  }

  public get isActive(): boolean {
    return this.elapsed >= 0;
  }

  public set instance(slot: number) {
    this.uniforms.uDissolveInstance.value = slot;
  }

  public start(bottom: number, top: number): void {
    this.bottom = bottom;
    this.top = top;
    this.elapsed = 0;
    this.apply();
  }

  public stop(): void {
    this.elapsed = -1;
    this.uniforms.uDissolveOn.value = 0;
    this.uniforms.uDissolveFlash.value = 0;
  }

  public update(delta: number): boolean {
    if (this.elapsed < 0) return false;
    this.elapsed += delta;
    if (this.elapsed < PICKUP_DISSOLVE.duration) {
      this.apply();
      return false;
    }
    this.stop();
    return true;
  }

  public patch(shader: THREE.WebGLProgramParametersWithUniforms): void {
    Object.assign(shader.uniforms, this.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\n${vertex}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${cut}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>\n${glow}`,
      );
  }

  private apply(): void {
    const progress = Math.min(1, this.elapsed / PICKUP_DISSOLVE.duration);
    this.uniforms.uDissolveOn.value = 1;
    this.uniforms.uDissolveCut.value = THREE.MathUtils.lerp(
      this.bottom,
      this.top,
      progress,
    );
    this.uniforms.uDissolveFlash.value =
      Math.sin(Math.PI * Math.min(1, progress * 1.3)) *
      PICKUP_DISSOLVE.flashGlow;
  }
}
