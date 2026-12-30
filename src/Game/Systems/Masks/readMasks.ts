import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MASKS } from '../../../Config/masks';
import emissive from '../../../Shaders/Patches/Mask/emissive.glsl';
import type { MaskId, MaskInfo, MaskShape } from '../../../Types/masks';
import { extendShader } from '../../Utils/shaderPatch';

export function readMasks({ scene }: GLTF): Map<MaskId, MaskShape> {
  const shapes = new Map<MaskId, MaskShape>();
  for (const { id, glow } of MASKS.list as readonly MaskInfo[]) {
    const mesh = scene.getObjectByName(id);
    if (!(mesh instanceof THREE.Mesh))
      throw new Error(`Mask model "${id}" is missing`);
    const { geometry, material } = mesh as THREE.Mesh<
      THREE.BufferGeometry,
      THREE.MeshStandardMaterial
    >;
    shapes.set(id, { geometry, map: material.map, glow: glow ?? 0 });
  }
  return shapes;
}

export function maskMaterial({
  map,
  glow,
}: MaskShape): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: glow,
    emissiveIntensity: MASKS.glowStrength,
    side: THREE.DoubleSide,
  });
  extendShader(material, 'mask', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\n${emissive}`,
    );
  });
  return material;
}
