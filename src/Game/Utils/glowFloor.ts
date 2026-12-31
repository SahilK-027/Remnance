import type * as THREE from 'three';
import glowFloor from '../../Shaders/Chunks/glowFloor.glsl';
import fragment from '../../Shaders/Patches/GlowFloor/fragment.glsl';
import { extendShader } from './shaderPatch';

export function floorGlow<Glow extends THREE.Material>(material: Glow): Glow {
  extendShader(material, 'glowFloor', (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${glowFloor}`)
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>\n${fragment}`,
      );
  });
  return material;
}
