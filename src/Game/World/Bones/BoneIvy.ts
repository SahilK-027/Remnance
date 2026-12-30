import * as THREE from 'three';
import { BONES } from '../../../Config/bones';
import fragment from '../../../Shaders/Patches/BoneIvy/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/BoneIvy/fragmentPars.glsl';
import { insertSurface } from '../../Utils/shaderPatch';
import type BoneMaterial from './BoneMaterial';

export default class BoneIvy {
  private static readonly CACHE_KEY = 'boneIvy';

  public readonly material: THREE.MeshLambertMaterial;

  public constructor(
    map: THREE.Texture,
    { uLeafSeasonMul, uLeafIce }: BoneMaterial['uniforms'],
  ) {
    this.material = new THREE.MeshLambertMaterial({
      map,
      vertexColors: true,
      alphaTest: BONES.ivyAlphaTest,
      side: THREE.DoubleSide,
    });
    this.material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, { uLeafSeasonMul, uLeafIce });
      insertSurface(shader, {
        vertexPars: '',
        vertex: '',
        fragmentPars,
        fragment,
      });
    };
    this.material.customProgramCacheKey = (): string => BoneIvy.CACHE_KEY;
  }

  public destroy(): void {
    this.material.dispose();
  }
}
