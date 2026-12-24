import * as THREE from 'three';
import { BEAR_EYES } from '../../../Config/bear';
import emissive from '../../../Shaders/Patches/BearEyes/emissive.glsl';
import fragmentPars from '../../../Shaders/Patches/BearEyes/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/BearEyes/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/BearEyes/vertexPars.glsl';
import { extendShader, type ShaderSource } from '../../Utils/shaderPatch';

export default class BearEyes {
  private readonly uniforms: {
    readonly uEyeLeft: THREE.IUniform<THREE.Vector3>;
    readonly uEyeRight: THREE.IUniform<THREE.Vector3>;
    readonly uEyeRadius: THREE.IUniform<number>;
    readonly uEyeColor: THREE.IUniform<THREE.Color>;
    readonly uEyeGlow: THREE.IUniform<number>;
  };

  public constructor() {
    this.uniforms = {
      uEyeLeft: { value: new THREE.Vector3(...BEAR_EYES.left) },
      uEyeRight: { value: new THREE.Vector3(...BEAR_EYES.right) },
      uEyeRadius: { value: BEAR_EYES.radius },
      uEyeColor: { value: new THREE.Color(BEAR_EYES.color) },
      uEyeGlow: { value: 0 },
    };
  }

  public attach(bear: THREE.Object3D): void {
    const materials = new Set<THREE.Material>();
    bear.traverse((child) => {
      if (!(child instanceof THREE.SkinnedMesh)) return;
      const mesh = child as THREE.SkinnedMesh;
      for (const material of [mesh.material].flat()) materials.add(material);
    });
    for (const material of materials)
      extendShader(material, 'bear-eyes', this.patch);
  }

  public update(night: number): void {
    this.uniforms.uEyeGlow.value = BEAR_EYES.glow * night;
  }

  private readonly patch = (shader: ShaderSource): void => {
    Object.assign(shader.uniforms, this.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${emissive}`,
      );
  };
}
