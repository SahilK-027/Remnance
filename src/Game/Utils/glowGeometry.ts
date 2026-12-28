import * as THREE from 'three';

export function withGlow(
  source: THREE.BufferGeometry,
  glow: THREE.InstancedBufferAttribute,
): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(source.getIndex());
  for (const [name, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(name, attribute);
  geometry.setAttribute('aGlow', glow);
  return geometry;
}
