import * as THREE from 'three';

export function dynamicAttribute(
  count: number,
  size: number,
): THREE.InstancedBufferAttribute {
  const attribute = new THREE.InstancedBufferAttribute(
    new Float32Array(count * size),
    size,
  );
  attribute.setUsage(THREE.DynamicDrawUsage);
  return attribute;
}
