import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { PHOTO } from '../../Config/photo';
import fragmentShader from '../../Shaders/PostFx/Photo/photoLook.frag';
import type { PhotoDetailConfig, PhotoLook } from '../../Types/photo';

export default class PhotoLookEffect extends Effect {
  private static readonly DIALS = [
    'strength',
    'brightness',
    'contrast',
    'warmth',
    'saturation',
    'vignette',
    'grain',
    'amount',
    'size',
    'seed',
  ] as const;

  public constructor() {
    const names = [
      'uKind',
      'uFrame',
      'uParticle',
      'uFocus',
      'uView',
      'uLines',
      'uGlowSamples',
    ];
    for (const dial of PhotoLookEffect.DIALS)
      names.push(PhotoLookEffect.uniformName(dial));
    super('PhotoLookEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map(names.map((name) => [name, new THREE.Uniform(0)])),
    });
  }

  public setLens(focusDistance: number, fov: number): void {
    this.setNumber('uFocus', focusDistance);
    this.setNumber('uView', 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
  }

  public setLook(look: PhotoLook, detail: PhotoDetailConfig): void {
    const { filters, frames, effects } = PHOTO;
    this.setNumber('uKind', PhotoLookEffect.shaderOf(filters, look.filter));
    this.setNumber('uFrame', PhotoLookEffect.shaderOf(frames, look.frame));
    this.setNumber('uParticle', PhotoLookEffect.shaderOf(effects, look.effect));
    this.setNumber('uLines', detail.lines);
    this.setNumber('uGlowSamples', detail.glowSamples);
    for (const dial of PhotoLookEffect.DIALS)
      this.setNumber(PhotoLookEffect.uniformName(dial), look[dial]);
  }

  private setNumber(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }

  private static uniformName(dial: string): string {
    return `u${dial.charAt(0).toUpperCase()}${dial.slice(1)}`;
  }

  private static shaderOf(
    choices: readonly { readonly id: string; readonly shader: number }[],
    id: string,
  ): number {
    return choices.find((choice) => choice.id === id)?.shader ?? 0;
  }
}
