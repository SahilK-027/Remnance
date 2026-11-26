import * as THREE from 'three';
import { PLAYER } from '../../Config/player';

export default class PlayerHurtFlash {
  private static readonly FRAGMENT = `#include <opaque_fragment>
  if (uHurt > 0.001) {
    float hurtRim = pow(1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0), 2.0);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uHurtColor * (0.8 + 0.7 * hurtRim), uHurt);
  }`;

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
        .replace(
          'void main() {',
          'uniform float uHurt;\nuniform vec3 uHurtColor;\nvoid main() {',
        )
        .replace('#include <opaque_fragment>', PlayerHurtFlash.FRAGMENT);
    };
    material.customProgramCacheKey = () => 'hurt';
  }
}
