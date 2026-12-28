import type * as THREE from 'three';
import color from '../../../Shaders/Patches/VertexRoughness/color.glsl';
import fragmentPars from '../../../Shaders/Patches/VertexRoughness/fragmentPars.glsl';
import roughness from '../../../Shaders/Patches/VertexRoughness/roughness.glsl';
import vertex from '../../../Shaders/Patches/VertexRoughness/vertex.glsl';
import vertexPars from '../../../Shaders/Patches/VertexRoughness/vertexPars.glsl';
import { extendShader } from '../../Utils/shaderPatch';

export function useVertexRoughness(material: THREE.Material): void {
  extendShader(material, 'vertexRoughness', (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${vertexPars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${fragmentPars}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${color}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>\n${roughness}`,
      );
  });
}
