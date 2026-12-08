import type * as THREE from 'three';

export function castShadowFromFront(
  mesh: THREE.Mesh,
  geometry: THREE.InstancedBufferGeometry,
  frontCount: () => number,
): void {
  let drawnCount = 0;
  mesh.onBeforeShadow = (): void => {
    drawnCount = geometry.instanceCount;
    geometry.instanceCount = Math.min(frontCount(), drawnCount);
  };
  mesh.onAfterShadow = (): void => {
    geometry.instanceCount = drawnCount;
  };
}
