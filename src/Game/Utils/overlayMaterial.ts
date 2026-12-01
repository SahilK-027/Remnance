import * as THREE from 'three';
import type { OverlayPatch } from '../../Types/shading';

export function createOverlayMaterial(
  key: string,
  uniforms: Record<string, THREE.IUniform>,
  patch: OverlayPatch,
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader): void => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${patch.vertexPars}`)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\n${patch.begin}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${patch.fragmentPars}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${patch.color}`,
      );
  };
  material.customProgramCacheKey = (): string => key;
  return material;
}
