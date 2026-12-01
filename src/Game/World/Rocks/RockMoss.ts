import * as THREE from 'three';
import { ROCKS } from '../../../Config/rocks';
import { TERRAIN } from '../../../Config/terrain';
import fragment from '../../../Shaders/Patches/RockMoss/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/RockMoss/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/RockMoss/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/RockMoss/vertexPars.glsl';
import type { MossParams } from '../../../Types/rocks';
import type { Season } from '../../../Types/seasons';

export default class RockMoss {
  private static readonly CACHE_KEY = 'rock-moss';

  private readonly uniforms: {
    readonly uMossAmount: THREE.IUniform<number>;
    readonly uMossSharpness: THREE.IUniform<number>;
    readonly uMossNoiseScale: THREE.IUniform<number>;
    readonly uMossDetailScale: THREE.IUniform<number>;
    readonly uMossDeep: THREE.IUniform<THREE.Color>;
    readonly uMossMid: THREE.IUniform<THREE.Color>;
    readonly uMossBright: THREE.IUniform<THREE.Color>;
    readonly uMossSeasonMul: THREE.IUniform<THREE.Vector3>;
    readonly uMossIce: THREE.IUniform<number>;
    readonly uIslandRadius: THREE.IUniform<number>;
    readonly uBeachRingWidth: THREE.IUniform<number>;
  };

  public constructor() {
    const { moss } = ROCKS;
    this.uniforms = {
      uMossAmount: { value: moss.amount },
      uMossSharpness: { value: moss.sharpness },
      uMossNoiseScale: { value: moss.noiseScale },
      uMossDetailScale: { value: moss.detailScale },
      uMossDeep: { value: RockMoss.linear(moss.colorDeep) },
      uMossMid: { value: RockMoss.linear(moss.colorMid) },
      uMossBright: { value: RockMoss.linear(moss.colorBright) },
      uMossSeasonMul: { value: new THREE.Vector3(1, 1, 1) },
      uMossIce: { value: 0 },
      uIslandRadius: { value: TERRAIN.islandRadius },
      uBeachRingWidth: { value: TERRAIN.beachWidth },
    };
  }

  public setParams(params: MossParams): void {
    this.uniforms.uMossAmount.value = params.amount;
    this.uniforms.uMossSharpness.value = params.sharpness;
    this.uniforms.uMossNoiseScale.value = params.noiseScale;
    this.uniforms.uMossDetailScale.value = params.detailScale;
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { season } = ROCKS.moss;
    const start = season[from];
    const end = season[to];
    this.uniforms.uMossSeasonMul.value.set(
      THREE.MathUtils.lerp(start.tint[0], end.tint[0], progress),
      THREE.MathUtils.lerp(start.tint[1], end.tint[1], progress),
      THREE.MathUtils.lerp(start.tint[2], end.tint[2], progress),
    );
    this.uniforms.uMossIce.value = THREE.MathUtils.lerp(
      start.ice,
      end.ice,
      progress,
    );
  }

  public apply(material: THREE.Material): void {
    material.onBeforeCompile = (shader) => {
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
    material.customProgramCacheKey = () => RockMoss.CACHE_KEY;
    material.needsUpdate = true;
  }

  private static linear(hex: number): THREE.Color {
    return new THREE.Color(hex).convertSRGBToLinear();
  }
}
