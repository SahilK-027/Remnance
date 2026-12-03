import type * as THREE from 'three';
import { extendShader } from '../../Utils/shaderPatch';

export function useVertexRoughness(material: THREE.Material): void {
  extendShader(material, 'vertexRoughness', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float _roughness;\nvarying float vPartRoughness;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPartRoughness = _roughness;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vPartRoughness;',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a = opacity;',
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= vPartRoughness;',
      );
  });
}
