import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/heat.frag';
import type { HeatLook } from '../../Types/postFx';

export default class HeatEffect extends Effect {
  public readonly clipToWorld: THREE.Matrix4;

  public constructor(bodies: THREE.Texture, bodyDepth: THREE.Texture) {
    const clipToWorld = new THREE.Matrix4();
    super('HeatEffect', fragmentShader, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ['uClipToWorld', new THREE.Uniform(clipToWorld)],
        ['uBodies', new THREE.Uniform(bodies)],
        ['uBodyDepth', new THREE.Uniform(bodyDepth)],
        ['uMidtone', new THREE.Uniform(0.2)],
        ['uGlow', new THREE.Uniform(0)],
        ['uPatches', new THREE.Uniform(0)],
        ['uWarmUp', new THREE.Uniform(0)],
      ]),
    });
    this.clipToWorld = clipToWorld;
  }

  public setLook({ midtone, glow, patches, warmUp }: HeatLook): void {
    this.setUniform('uMidtone', midtone);
    this.setUniform('uGlow', glow);
    this.setUniform('uPatches', patches);
    this.setUniform('uWarmUp', warmUp);
  }

  private setUniform(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }
}
