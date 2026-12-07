import * as THREE from 'three';
import { BONES } from '../../../Config/bones';
import { ROCKS } from '../../../Config/rocks';
import fragment from '../../../Shaders/Patches/Bones/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/Bones/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/Bones/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/Bones/vertexPars.glsl';
import type { Season } from '../../../Types/seasons';

export default class BoneMaterial {
  private static readonly CACHE_KEY = 'bones';

  public readonly uniforms: {
    readonly uBoneStain: THREE.IUniform<THREE.Color>;
    readonly uBoneCavity: THREE.IUniform<THREE.Color>;
    readonly uBoneDirt: THREE.IUniform<THREE.Color>;
    readonly uBoneGrainScale: THREE.IUniform<number>;
    readonly uBoneDirtHeight: THREE.IUniform<number>;
    readonly uBoneAoStrength: THREE.IUniform<number>;
    readonly uLeafDeep: THREE.IUniform<THREE.Color>;
    readonly uLeafMid: THREE.IUniform<THREE.Color>;
    readonly uLeafBright: THREE.IUniform<THREE.Color>;
    readonly uLeafSeasonMul: THREE.IUniform<THREE.Vector3>;
    readonly uLeafIce: THREE.IUniform<number>;
  };
  public readonly material: THREE.MeshStandardMaterial;

  public constructor() {
    const { look } = BONES;
    const { moss } = ROCKS;
    this.uniforms = {
      uBoneStain: {
        value: new THREE.Color(look.stain).convertSRGBToLinear(),
      },
      uBoneCavity: {
        value: new THREE.Color(look.cavity).convertSRGBToLinear(),
      },
      uBoneDirt: { value: new THREE.Color(look.dirt).convertSRGBToLinear() },
      uBoneGrainScale: { value: look.grainScale },
      uBoneDirtHeight: { value: look.dirtHeight },
      uBoneAoStrength: { value: look.aoStrength },
      uLeafDeep: {
        value: new THREE.Color(moss.colorDeep).convertSRGBToLinear(),
      },
      uLeafMid: { value: new THREE.Color(moss.colorMid).convertSRGBToLinear() },
      uLeafBright: {
        value: new THREE.Color(moss.colorBright).convertSRGBToLinear(),
      },
      uLeafSeasonMul: { value: new THREE.Vector3(1, 1, 1) },
      uLeafIce: { value: 0 },
    };
    this.material = new THREE.MeshStandardMaterial({
      color: look.color,
      roughness: look.roughness,
      metalness: 0,
    });

    this.setPatch();
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { season } = ROCKS.moss;
    const start = season[from];
    const end = season[to];
    this.uniforms.uLeafSeasonMul.value.set(
      THREE.MathUtils.lerp(start.tint[0], end.tint[0], progress),
      THREE.MathUtils.lerp(start.tint[1], end.tint[1], progress),
      THREE.MathUtils.lerp(start.tint[2], end.tint[2], progress),
    );
    this.uniforms.uLeafIce.value = THREE.MathUtils.lerp(
      start.ice,
      end.ice,
      progress,
    );
  }

  public resetLook(): void {
    const { look } = BONES;
    this.uniforms.uBoneAoStrength.value = look.aoStrength;
    this.uniforms.uBoneGrainScale.value = look.grainScale;
    this.uniforms.uBoneDirtHeight.value = look.dirtHeight;
    this.material.roughness = look.roughness;
  }

  public destroy(): void {
    this.material.dispose();
  }

  private setPatch(): void {
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${vertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${vertex}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\n${fragment}`,
        );
    };
    this.material.customProgramCacheKey = () => BoneMaterial.CACHE_KEY;
  }
}
