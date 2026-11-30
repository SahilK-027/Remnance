import type * as THREE from 'three';

export type ShaderSource = Parameters<THREE.Material['onBeforeCompile']>[0];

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
