import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import type HeightField from './HeightField';

export default class Terrain {
  public readonly mesh: THREE.Mesh<
    THREE.BufferGeometry,
    THREE.MeshStandardMaterial
  >;

  public constructor(heightField: HeightField) {
    this.mesh = new THREE.Mesh(
      this.buildGeometry(heightField),
      new THREE.MeshStandardMaterial({ color: TERRAIN.color }),
    );
    this.mesh.receiveShadow = true;
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }

  private buildGeometry(heightField: HeightField): THREE.BufferGeometry {
    const { width, depth, segments, meshStep } = TERRAIN;
    const cells = segments / meshStep;
    const side = cells + 1;
    const positions = new Float32Array(side * side * 3);
    const indices = new Uint32Array(cells * cells * 6);

    for (let row = 0; row < side; row++) {
      for (let col = 0; col < side; col++) {
        const i = (row * side + col) * 3;
        positions[i] = (col / cells - 0.5) * width;
        positions[i + 1] = heightField.vertex(col * meshStep, row * meshStep);
        positions[i + 2] = (row / cells - 0.5) * depth;
      }
    }

    let k = 0;
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col < cells; col++) {
        const a = row * side + col;
        const b = a + 1;
        const c = a + side;
        const d = c + 1;
        indices[k++] = a;
        indices[k++] = c;
        indices[k++] = b;
        indices[k++] = b;
        indices[k++] = c;
        indices[k++] = d;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    return geometry;
  }
}
