import * as THREE from 'three';
import { FLOATING_ROCKS } from '../../../Config/floatingRocks';
import fragment from '../../../Shaders/Patches/FloatingRock/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/FloatingRock/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/FloatingRock/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/FloatingRock/vertexPars.glsl';
import type { FloatingRockLook } from '../../../Types/floatingRocks';

export default class FloatingRockMaterial {
  private static readonly CACHE_KEY = 'floatingRock';

  public readonly material: THREE.MeshStandardMaterial;

  public constructor(texture: THREE.Texture, look: FloatingRockLook) {
    this.material = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 1,
      metalness: 0,
    });
    this.material.defines = FloatingRockMaterial.defines();
    this.material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, look);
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
    this.material.customProgramCacheKey = (): string =>
      FloatingRockMaterial.CACHE_KEY;
  }

  public destroy(): void {
    this.material.dispose();
  }

  private static defines(): Record<string, string> {
    const { moss, stone } = FLOATING_ROCKS;
    return {
      MOSS_GREEN_FROM: moss.greenFrom.toFixed(3),
      MOSS_GREEN_TO: moss.greenTo.toFixed(3),
      MOSS_SHADE_FROM: moss.shadeFrom.toFixed(3),
      MOSS_SHADE_TO: moss.shadeTo.toFixed(3),
      STONE_LIGHT_MID: stone.lightMid.toFixed(3),
      STONE_LIGHT_GAIN: stone.lightGain.toFixed(3),
    };
  }
}
