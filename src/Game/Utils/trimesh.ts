import * as THREE from 'three';

export function appendTrimesh(
  geometry: THREE.BufferGeometry,
  matrix: THREE.Matrix4,
  vertices: number[],
  indices: number[],
): void {
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  const base = vertices.length / 3;
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).applyMatrix4(matrix);
    vertices.push(point.x, point.y, point.z);
  }
  const index = geometry.getIndex();
  if (index) {
    for (let i = 0; i < index.count; i++) indices.push(base + index.getX(i));
  } else {
    for (let i = 0; i < position.count; i++) indices.push(base + i);
  }
}
