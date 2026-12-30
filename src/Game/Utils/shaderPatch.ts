import * as THREE from 'three';

export type ShaderSource = Parameters<THREE.Material['onBeforeCompile']>[0];

export const LIGHTS =
  /#include <lights_fragment_begin>\s*#include <lights_fragment_maps>\s*#include <lights_fragment_end>/;

export interface SurfaceCode {
  readonly vertexPars: string;
  readonly vertex: string;
  readonly fragmentPars: string;
  readonly fragment: string;
}

export function insertSurface(shader: ShaderSource, code: SurfaceCode): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${code.vertexPars}`)
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n${code.vertex}`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${code.fragmentPars}`)
    .replace(
      '#include <map_fragment>',
      `#include <map_fragment>\n${code.fragment}`,
    );
}

export function extendShader(
  material: THREE.Material,
  key: string,
  patch: (shader: ShaderSource) => void,
): void {
  const previous = material.onBeforeCompile.bind(material);
  const previousKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer): void => {
    previous(shader, renderer);
    patch(shader);
  };
  material.customProgramCacheKey = (): string => `${previousKey}_${key}`;
  material.needsUpdate = true;
}

export function extendMaterials(
  root: THREE.Object3D,
  kind: typeof THREE.Mesh | typeof THREE.SkinnedMesh,
  key: string,
  patch: (shader: ShaderSource) => void,
): void {
  const materials = new Set<THREE.Material>();
  root.traverse((child) => {
    if (!(child instanceof kind)) return;
    const mesh = child as THREE.Mesh;
    for (const material of [mesh.material].flat()) materials.add(material);
  });
  for (const material of materials) extendShader(material, key, patch);
}
