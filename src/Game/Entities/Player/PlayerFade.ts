import * as THREE from 'three';
import { CAMERA } from '../../../Config/camera';
import { PLAYER } from '../../../Config/player';
import fragment from '../../../Shaders/Patches/PlayerFade/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/PlayerFade/fragmentPars.glsl';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class PlayerFade {
  private readonly solid: THREE.IUniform<number>;
  private readonly covered: WeakSet<THREE.Material>;
  private readonly nearest: THREE.Vector3; // the point of the body closest to the camera

  public isOff: boolean; // a film shot may come close to her

  public constructor(root: THREE.Object3D) {
    this.solid = { value: 1 };
    this.covered = new WeakSet();
    this.nearest = new THREE.Vector3();
    this.isOff = false;
    this.cover(root);
  }

  public cover(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      for (const material of [mesh.material].flat()) {
        if (this.covered.has(material)) continue;
        this.covered.add(material);
        extendShader(material, 'fade', this.patch);
      }
    });
  }

  public update(
    feet: THREE.Vector3,
    camera: THREE.Vector3,
    delta: number,
  ): void {
    const { gone, solid, ease } = CAMERA.playerFade;
    const { clamp, smoothstep } = THREE.MathUtils;
    const height = clamp(camera.y, feet.y, feet.y + PLAYER.height);
    const distance = this.nearest
      .set(feet.x, height, feet.z)
      .distanceTo(camera);
    const target = this.isOff ? 1 : smoothstep(distance, gone, solid);
    this.solid.value +=
      (target - this.solid.value) * (1 - Math.exp(-ease * delta));
  }

  private readonly patch = (shader: ShaderSource): void => {
    shader.uniforms.uSolid = this.solid;
    shader.fragmentShader = shader.fragmentShader.replace(
      'void main() {',
      `${fragmentPars}\nvoid main() {\n${fragment}`,
    );
  };
}
