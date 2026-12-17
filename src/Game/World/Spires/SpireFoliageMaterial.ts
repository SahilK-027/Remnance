import * as THREE from 'three';
import { SPIRES } from '../../../Config/spires';

export default class SpireFoliageMaterial {
  private static readonly CACHE_KEY = 'spireFoliage';

  public readonly material: THREE.MeshLambertMaterial;

  public constructor(dark: THREE.IUniform, light: THREE.IUniform) {
    this.material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.material.onBeforeCompile = (shader): void => {
      shader.uniforms.uPaintColor1 = dark;
      shader.uniforms.uPaintColor2 = light;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uPaintColor1;\nuniform vec3 uPaintColor2;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>\ndiffuseColor.rgb = mix(uPaintColor1, uPaintColor2, ${SPIRES.foliageLight.toFixed(2)});`,
        );
    };
    this.material.customProgramCacheKey = (): string =>
      SpireFoliageMaterial.CACHE_KEY;
  }

  public destroy(): void {
    this.material.dispose();
  }
}
