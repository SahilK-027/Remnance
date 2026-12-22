import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import { PHOTO } from '../../Config/photo';
import fragmentShader from '../../Shaders/PostFx/Photo/photoFocus.frag';

export default class PhotoFocusEffect extends Effect {
  private readonly focus: THREE.Uniform<number>;
  private readonly radius: THREE.Uniform<number>;
  private readonly samples: THREE.Uniform<number>;

  public constructor() {
    const focus = new THREE.Uniform(1);
    const radius = new THREE.Uniform(0);
    const samples = new THREE.Uniform<number>(PHOTO.detail.full.blurSamples);
    super('PhotoFocusEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['uFocus', focus],
        ['uKeep', new THREE.Uniform(PHOTO.focus.keep)],
        ['uRadius', radius],
        ['uSamples', samples],
      ]),
    });
    this.focus = focus;
    this.radius = radius;
    this.samples = samples;
  }

  public setFocus(distance: number, blur: number, samples: number): void {
    this.focus.value = distance;
    this.radius.value = blur * PHOTO.focus.radius;
    this.samples.value = samples;
  }
}
