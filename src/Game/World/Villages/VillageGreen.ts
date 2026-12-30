import * as THREE from 'three';
import { VILLAGES } from '../../../Config/villages';
import fragment from '../../../Shaders/Patches/VillageGreen/fragment.glsl';
import fragmentPars from '../../../Shaders/Patches/VillageGreen/fragmentPars.glsl';
import tint from '../../../Shaders/Patches/VillageGreen/tint.glsl';
import type { Season } from '../../../Types/seasons';
import { insertSurface } from '../../Utils/shaderPatch';

export default class VillageGreen {
  private static readonly CACHE_KEY = 'villageGreen';
  private static readonly TINTED = '#include <color_fragment>'; // picture and painted shade are both in by then

  private readonly target: THREE.Vector3;
  private readonly uniforms: {
    readonly uGreenTint: THREE.IUniform<THREE.Vector3>;
    readonly uGreenGold: THREE.IUniform<number>;
    readonly uGreenFrost: THREE.IUniform<number>;
    readonly uGreenStain: THREE.IUniform<number>;
  };

  public constructor() {
    this.target = new THREE.Vector3();
    this.uniforms = {
      uGreenTint: { value: new THREE.Vector3(1, 1, 1) },
      uGreenGold: { value: 0 },
      uGreenFrost: { value: 0 },
      uGreenStain: { value: VILLAGES.greenStain },
    };
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    const { [from]: start, [to]: end } = VILLAGES.green;
    const { uGreenTint, uGreenGold, uGreenFrost } = this.uniforms;
    uGreenTint.value
      .fromArray(start.tint)
      .lerp(this.target.fromArray(end.tint), progress);
    uGreenGold.value = THREE.MathUtils.lerp(start.gold, end.gold, progress);
    uGreenFrost.value = THREE.MathUtils.lerp(start.frost, end.frost, progress);
  }

  public apply(material: THREE.Material): void {
    material.onBeforeCompile = (shader): void => {
      Object.assign(shader.uniforms, this.uniforms);
      insertSurface(shader, {
        vertexPars: '',
        vertex: '',
        fragmentPars,
        fragment,
      });
      shader.fragmentShader = shader.fragmentShader.replace(
        VillageGreen.TINTED,
        `${VillageGreen.TINTED}\n${tint}`,
      );
    };
    material.customProgramCacheKey = (): string => VillageGreen.CACHE_KEY;
  }
}
