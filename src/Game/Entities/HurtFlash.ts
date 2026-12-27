import * as THREE from 'three';
import { PLAYER } from '../../Config/player';
import fragment from '../../Shaders/Patches/HurtFlash/fragment.glsl';
import fragmentPars from '../../Shaders/Patches/HurtFlash/fragmentPars.glsl';
import { extendShader, type ShaderSource } from '../Utils/shaderPatch';

export default class HurtFlash {
  private static readonly ATTACK = 1.4;
  private static readonly PEAK = 0.85;

  private readonly amount: THREE.IUniform<number>;
  private readonly fireLight: THREE.IUniform<number>;
  private readonly color: THREE.IUniform<THREE.Color>;
  private readonly light: THREE.IUniform<THREE.Color>;

  public constructor(root: THREE.Object3D) {
    this.amount = { value: 0 };
    this.fireLight = { value: 0 };
    this.color = { value: new THREE.Color(PLAYER.health.flashColor) };
    this.light = { value: new THREE.Color(PLAYER.health.flashLight) };
    const materials = new Set<THREE.Material>();
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      for (const material of [mesh.material].flat()) materials.add(material);
    });
    for (const material of materials)
      extendShader(material, 'hurt', this.patch);
  }

  public static strength(timeLeft: number): number {
    const share = Math.max(0, timeLeft) / PLAYER.health.flashTime;
    return Math.min(1, share * HurtFlash.ATTACK) * HurtFlash.PEAK;
  }

  public set(flash: number): void {
    this.amount.value = flash;
  }

  public setFireLight(strength: number): void {
    this.fireLight.value = strength;
  }

  private readonly patch = (shader: ShaderSource): void => {
    shader.uniforms.uHurt = this.amount;
    shader.uniforms.uFireLight = this.fireLight;
    shader.uniforms.uHurtColor = this.color;
    shader.uniforms.uHurtLight = this.light;
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `${fragmentPars}\nvoid main() {`)
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>\n${fragment}`,
      );
  };
}
