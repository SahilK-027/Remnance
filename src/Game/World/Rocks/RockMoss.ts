import * as THREE from 'three';
import { ROCKS } from '../../../Config/rocks';
import { TERRAIN } from '../../../Config/terrain';
import fragment from '../../../Shaders/Patches/RockMoss/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/RockMoss/fragmentPars.glsl';
import vertex from '../../../Shaders/Patches/RockMoss/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/RockMoss/vertexPars.glsl';
import type { Season } from '../../../Types/seasons';
import { insertSurface } from '../../Utils/shaderPatch';

export default class RockMoss {
  private static readonly CACHE_KEY = 'rock-moss';

  private readonly uniforms: {
    readonly uMossPaint: THREE.IUniform<THREE.Texture>;
    readonly uPaintColor1: THREE.IUniform;
    readonly uPaintColor2: THREE.IUniform;
    readonly uMossIce: THREE.IUniform<number>;
    readonly uIslandRadius: THREE.IUniform<number>;
    readonly uBeachRingWidth: THREE.IUniform<number>;
  };

  public constructor(
    paint: THREE.Texture,
    paintDark: THREE.IUniform,
    paintLight: THREE.IUniform,
  ) {
    paint.anisotropy = ROCKS.mossAnisotropy;
    this.uniforms = {
      uMossPaint: { value: paint },
      uPaintColor1: paintDark,
      uPaintColor2: paintLight,
      uMossIce: { value: 0 },
      uIslandRadius: { value: TERRAIN.islandRadius },
      uBeachRingWidth: { value: TERRAIN.beachWidth },
    };
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { season } = ROCKS.moss;
    const start = season[from];
    const end = season[to];
    this.uniforms.uMossIce.value = THREE.MathUtils.lerp(
      start.ice,
      end.ice,
      progress,
    );
  }

  public apply(material: THREE.Material): void {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      insertSurface(shader, {
        vertexPars,
        vertex,
        fragmentPars,
        fragment,
      });
    };
    material.customProgramCacheKey = () => RockMoss.CACHE_KEY;
    material.needsUpdate = true;
  }
}
