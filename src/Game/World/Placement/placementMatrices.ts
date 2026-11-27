import * as THREE from 'three';
import { PLACEMENT_FIELD } from '../../../Config/placement';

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
    const row = i * fieldCount;
    const x = rows[row + PLACEMENT_FIELD.x] ?? 0;
    const groundY = rows[row + PLACEMENT_FIELD.groundY] ?? 0;
    const z = rows[row + PLACEMENT_FIELD.z] ?? 0;
    const yaw = rows[row + PLACEMENT_FIELD.yaw] ?? 0;
    const size = rows[row + PLACEMENT_FIELD.scale] ?? 1;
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
    positions[i * 2] = rows[i * fieldCount + PLACEMENT_FIELD.x] ?? 0;
    positions[i * 2 + 1] = rows[i * fieldCount + PLACEMENT_FIELD.z] ?? 0;
  }
  return positions;
}
