import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/heat.frag';
import type { HeatLook } from '../../Types/postFx';

export default class HeatEffect extends Effect {
  public readonly clipToWorld: THREE.Matrix4;
  public readonly sunDirection: THREE.Vector3;
  public readonly viewForward: THREE.Vector3;

  public constructor(bodies: THREE.Texture, bodyDepth: THREE.Texture) {
    const clipToWorld = new THREE.Matrix4();
    const sunDirection = new THREE.Vector3(0, 1, 0);
    const viewForward = new THREE.Vector3(0, 0, -1);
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
        ['uSunDirection', new THREE.Uniform(sunDirection)],
        ['uSunVisible', new THREE.Uniform(0)],
        ['uViewForward', new THREE.Uniform(viewForward)],
      ]),
    });
    this.clipToWorld = clipToWorld;
    this.sunDirection = sunDirection;
    this.viewForward = viewForward;
  }

  public setLook(look: HeatLook): void {
    const { midtone, glow, patches, warmUp, sunVisible } = look;
    this.setUniform('uMidtone', midtone);
    this.setUniform('uGlow', glow);
    this.setUniform('uPatches', patches);
    this.setUniform('uWarmUp', warmUp);
    this.setUniform('uSunVisible', sunVisible);
  }

  private setUniform(name: string, value: number): void {
    const uniform = this.uniforms.get(name);
    if (uniform) uniform.value = value;
  }
}
