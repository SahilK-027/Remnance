import { BlendFunction, Effect } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/sprint.frag';
import type { SprintBlurParams } from '../../Types/postFx';

export default class SprintEffect extends Effect {
  private readonly params: SprintBlurParams;

  public constructor(params: SprintBlurParams) {
    super('SprintEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uStrength', new THREE.Uniform(0)],
        ['uAspect', new THREE.Uniform(1)],
        ['uBlurRadius', new THREE.Uniform(params.blurRadius)],
        ['uFogSoftness', new THREE.Uniform(params.softness)],
        ['uRadiusInnerRest', new THREE.Uniform(params.innerRest)],
        ['uRadiusInnerSprint', new THREE.Uniform(params.innerSprint)],
        ['uRadiusOuterRest', new THREE.Uniform(params.outerRest)],
        ['uRadiusOuterSprint', new THREE.Uniform(params.outerSprint)],
      ]),
    });
    this.params = params;
  }

  public apply(strength: number): void {
    const { params } = this;
    this.setUniform('uStrength', strength);
    this.setUniform('uBlurRadius', params.blurRadius);
    this.setUniform('uFogSoftness', params.softness);
    this.setUniform('uRadiusInnerRest', params.innerRest);
    this.setUniform('uRadiusInnerSprint', params.innerSprint);
    this.setUniform('uRadiusOuterRest', params.outerRest);
    this.setUniform('uRadiusOuterSprint', params.outerSprint);
  }

  public override setSize(width: number, height: number): void {
    this.setUniform('uAspect', width / height);
  }

  private setUniform(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }
}
