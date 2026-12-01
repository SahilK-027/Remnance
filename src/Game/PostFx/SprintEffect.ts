import { BlendFunction, Effect } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/sprint.frag';
import type { SprintBlurSettings } from '../../Types/postFx';

export default class SprintEffect extends Effect {
  private readonly settings: SprintBlurSettings;

  public constructor(settings: SprintBlurSettings) {
    super('SprintEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, THREE.Uniform>([
        ['uStrength', new THREE.Uniform(0)],
        ['uAspect', new THREE.Uniform(1)],
        ['uBlurRadius', new THREE.Uniform(settings.blurRadius)],
        ['uFogSoftness', new THREE.Uniform(settings.softness)],
        ['uRadiusInnerRest', new THREE.Uniform(settings.innerRest)],
        ['uRadiusInnerSprint', new THREE.Uniform(settings.innerSprint)],
        ['uRadiusOuterRest', new THREE.Uniform(settings.outerRest)],
        ['uRadiusOuterSprint', new THREE.Uniform(settings.outerSprint)],
      ]),
    });
    this.settings = settings;
  }

  public apply(strength: number): void {
    const { settings } = this;
    this.setUniform('uStrength', strength);
    this.setUniform('uBlurRadius', settings.blurRadius);
    this.setUniform('uFogSoftness', settings.softness);
    this.setUniform('uRadiusInnerRest', settings.innerRest);
    this.setUniform('uRadiusInnerSprint', settings.innerSprint);
    this.setUniform('uRadiusOuterRest', settings.outerRest);
    this.setUniform('uRadiusOuterSprint', settings.outerSprint);
  }

  public override setSize(width: number, height: number): void {
    this.setUniform('uAspect', width / height);
  }

  private setUniform(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }
}
