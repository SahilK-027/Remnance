import * as THREE from 'three';
import { FLOATING_ROCKS } from '../../../Config/floatingRocks';
import { SPIRES } from '../../../Config/spires';
import fragment from '../../../Shaders/Patches/SpireRock/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/SpireRock/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/SpireRock/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/SpireRock/vertexPars.glsl';
import type { FloatingRockLook } from '../../../Types/floatingRocks';

export default class SpireRockMaterial {
  private static readonly CACHE_KEY = 'spireRock';

  public readonly material: THREE.MeshStandardMaterial;

  public constructor(look: FloatingRockLook) {
    this.material = new THREE.MeshStandardMaterial({
      roughness: 1,
      metalness: 0,
    });
    this.material.defines = SpireRockMaterial.defines();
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
      SpireRockMaterial.CACHE_KEY;
  }

  public destroy(): void {
    this.material.dispose();
  }

  private static defines(): Record<string, string> {
    const { moss, stone } = FLOATING_ROCKS;
    const { patchScale, toneScale, cover, up } = SPIRES.surface;
    return {
      PATCH_SCALE: patchScale.toFixed(3),
      TONE_SCALE: toneScale.toFixed(3),
      COVER_FROM: cover[0].toFixed(3),
      COVER_TO: cover[1].toFixed(3),
      UP_FROM: up[0].toFixed(3),
      UP_TO: up[1].toFixed(3),
      MOSS_SHADE_FROM: moss.shadeFrom.toFixed(3),
      MOSS_SHADE_TO: moss.shadeTo.toFixed(3),
      STONE_LIGHT_MID: stone.lightMid.toFixed(3),
      STONE_LIGHT_GAIN: stone.lightGain.toFixed(3),
    };
  }
}
