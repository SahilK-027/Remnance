import * as THREE from 'three';

const MATRIX_SIZE = 16;
const UP = new THREE.Vector3(0, 1, 0);

export function placementMatrices(
  rows: Float32Array,
  fieldCount: number,
  halfHeight: number,
): Float32Array {
  const count = rows.length / fieldCount;
  const matrices = new Float32Array(count * MATRIX_SIZE);
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const scale = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const [x = 0, groundY = 0, z = 0, yaw = 0, size = 1] = rows.subarray(
      i * fieldCount,
      i * fieldCount + fieldCount,
    );
    position.set(x, groundY + halfHeight * size, z);
    rotation.setFromAxisAngle(UP, yaw);
    scale.setScalar(size);
    matrix.compose(position, rotation, scale);
    matrix.toArray(matrices, i * MATRIX_SIZE);
  }
  return matrices;
}

export function placementPositions(
  rows: Float32Array,
  fieldCount: number,
): Float32Array {
  const count = rows.length / fieldCount;
  const positions = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    positions[i * 2] = rows[i * fieldCount] ?? 0;
    positions[i * 2 + 1] = rows[i * fieldCount + 2] ?? 0;
  }
  return positions;
}
