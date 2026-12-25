import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';

export default class WindWisps {
  private static readonly STRANDS = 3;
  private static readonly SEGMENTS = 16;
  private static readonly FORWARD = new THREE.Vector3(0, 0, 1);

  private readonly geometry: THREE.BufferGeometry;

  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  public constructor(
    material: THREE.ShaderMaterial,
    axis: THREE.Vector3,
    length: number,
  ) {
    this.geometry = WindWisps.createGeometry();
    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = ARCHERY.trailRenderOrder;
    this.mesh.quaternion.setFromUnitVectors(WindWisps.FORWARD, axis);
    this.mesh.scale.setScalar(length);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }

  private static createGeometry(): THREE.BufferGeometry {
    const { STRANDS, SEGMENTS } = WindWisps;
    const points: number[] = [];
    const indices: number[] = [];
    for (let strand = 0; strand < STRANDS; strand++) {
      for (let i = 0; i <= SEGMENTS; i++) {
        const corner = points.length / 3;
        points.push(i / SEGMENTS, 1, strand, i / SEGMENTS, -1, strand);
        if (i === SEGMENTS) continue;
        indices.push(corner, corner + 1, corner + 2);
        indices.push(corner + 2, corner + 1, corner + 3);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(points, 3),
    );
    geometry.setIndex(indices);
    return geometry;
  }
}
