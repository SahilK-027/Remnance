import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import fragment from '../../../Shaders/Patches/HurtFlash/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/HurtFlash/fragmentPars.glsl';

export default class PlayerHurtFlash {
  private readonly amount: THREE.IUniform<number>;
  private readonly color: THREE.IUniform<THREE.Color>;

  public constructor(root: THREE.Object3D) {
    this.amount = { value: 0 };
    this.color = { value: new THREE.Color(PLAYER.health.flashColor) };
    root.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.material instanceof THREE.Material
      ) {
        this.patch(child.material);
      }
    });
  }

  public set(flash: number): void {
    this.amount.value = flash;
  }

  private patch(material: THREE.Material): void {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHurt = this.amount;
      shader.uniforms.uHurtColor = this.color;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${fragmentPars}\nvoid main() {`)
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>\n${fragment}`,
        );
    };
    material.customProgramCacheKey = () => 'hurt';
  }
}
