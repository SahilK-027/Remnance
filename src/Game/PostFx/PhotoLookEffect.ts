import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { PHOTO } from '../../Config/photo';
import fragmentShader from '../../Shaders/PostFx/Photo/photoLook.frag';
import type {
  PhotoDetailConfig,
  PhotoLens,
  PhotoLook,
} from '../../Types/photo';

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

  private readonly up: THREE.Vector3;

  public constructor() {
    const up = new THREE.Vector3(0, 1, 0);
    const names = [
      'uKind',
      'uFrame',
      'uParticle',
      'uFocus',
      'uView',
      'uGround',
      'uTrail',
      'uLines',
      'uGlowSamples',
    ];
    for (const dial of PhotoLookEffect.DIALS)
      names.push(PhotoLookEffect.uniformName(dial));
    super('PhotoLookEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ...names.map((name) => [name, new THREE.Uniform(0)] as const),
        ['uUp', new THREE.Uniform(up)],
      ]),
    });
    this.up = up;
  }

  public setLens(
    { focusDistance, ground, echoStep }: PhotoLens,
    camera: THREE.PerspectiveCamera,
  ): void {
    const view = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.setNumber('uFocus', focusDistance);
    this.setNumber('uView', view);
    this.setNumber('uGround', ground);
    this.setNumber('uTrail', echoStep / (focusDistance * view * camera.aspect));
    this.up.setFromMatrixColumn(camera.matrixWorldInverse, 1);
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
