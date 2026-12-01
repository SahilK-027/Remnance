import * as THREE from 'three';
import { ARCHERY } from '../../../Config/archery';

export default class ArrowTrail {
  private readonly samples: Float32Array; // xyz ring buffer, oldest at start
  private readonly positions: Float32Array;
  private readonly alphas: Float32Array;
  private readonly distances: Float32Array; // 0 tail, 1 head
  private readonly geometry: THREE.BufferGeometry;
  private readonly direction: THREE.Vector3;
  private readonly right: THREE.Vector3;
  private readonly point: THREE.Vector3;
  private readonly after: THREE.Vector3;
  private start: number;
  private count: number;

  public readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  public constructor(material: THREE.ShaderMaterial) {
    const length = ARCHERY.trailLength;
    this.samples = new Float32Array(length * 3);
    this.positions = new Float32Array(length * 2 * 3);
    this.alphas = new Float32Array(length * 2);
    this.distances = new Float32Array(length * 2);
    this.geometry = ArrowTrail.createGeometry(
      length,
      this.positions,
      this.alphas,
      this.distances,
    );
    this.direction = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.point = new THREE.Vector3();
    this.after = new THREE.Vector3();
    this.start = 0;
    this.count = 0;

    this.mesh = new THREE.Mesh(this.geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = ARCHERY.trailRenderOrder;
    this.mesh.visible = false;
  }

  public reset(): void {
    this.start = 0;
    this.count = 0;
    this.mesh.visible = false;
    this.geometry.setDrawRange(0, 0);
  }

  public record(head: THREE.Vector3): void {
    const length = ARCHERY.trailLength;
    if (this.count >= 2) {
      const previous = this.readSample(this.count - 2, this.point);
      if (previous.distanceTo(head) < ARCHERY.trailSpacing) {
        this.writeSample(this.count - 1, head);
        return;
      }
    }
    if (this.count < length) {
      this.count++;
    } else {
      this.start = (this.start + 1) % length;
    }
    this.writeSample(this.count - 1, head);
  }

  public update(cameraPosition: THREE.Vector3, width: number): void {
    const count = this.count;
    if (count < 2) {
      this.mesh.visible = false;
      return;
    }

    const { smoothstep } = THREE.MathUtils;
    const halfWidth = width * 0.5;
    for (let i = 0; i < count; i++) {
      const share = i / (count - 1);
      const widthShape = smoothstep(share, 0, 0.55) * (0.7 + 0.3 * (1 - share));
      const fade = smoothstep(share, 0, 0.45);
      const point = this.readSample(i, this.point);

      this.direction
        .copy(this.readSample(Math.min(i + 1, count - 1), this.after))
        .sub(this.readSample(Math.max(i - 1, 0), this.right));
      if (this.direction.lengthSq() < 1e-10) this.direction.set(0, 0, 1);
      else this.direction.normalize();

      this.right.copy(cameraPosition).sub(point).cross(this.direction);
      if (this.right.lengthSq() < 1e-10) this.right.set(1, 0, 0);
      else this.right.normalize();

      const offset = halfWidth * widthShape;
      const vertex = i * 6;
      this.positions[vertex] = point.x + this.right.x * offset;
      this.positions[vertex + 1] = point.y + this.right.y * offset;
      this.positions[vertex + 2] = point.z + this.right.z * offset;
      this.positions[vertex + 3] = point.x - this.right.x * offset;
      this.positions[vertex + 4] = point.y - this.right.y * offset;
      this.positions[vertex + 5] = point.z - this.right.z * offset;

      const pair = i * 2;
      this.alphas[pair] = this.alphas[pair + 1] = fade;
      this.distances[pair] = this.distances[pair + 1] = share;
    }

    const { attributes } = this.geometry;
    this.geometry.setDrawRange(0, (count - 1) * 6);
    if (attributes.position) attributes.position.needsUpdate = true;
    if (attributes.aAlpha) attributes.aAlpha.needsUpdate = true;
    if (attributes.aDistance) attributes.aDistance.needsUpdate = true;
    this.mesh.visible = true;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
  }

  private readSample(index: number, out: THREE.Vector3): THREE.Vector3 {
    return out.fromArray(
      this.samples,
      ((this.start + index) % ARCHERY.trailLength) * 3,
    );
  }

  private writeSample(index: number, point: THREE.Vector3): void {
    point.toArray(
      this.samples,
      ((this.start + index) % ARCHERY.trailLength) * 3,
    );
  }

  private static createGeometry(
    length: number,
    positions: Float32Array,
    alphas: Float32Array,
    distances: Float32Array,
  ): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const sides = new Float32Array(length * 2);
    for (let i = 0; i < length; i++) {
      sides[i * 2] = 1;
      sides[i * 2 + 1] = -1;
    }
    const indices: number[] = [];
    for (let i = 0; i < length - 1; i++) {
      const corner = i * 2;
      indices.push(
        corner,
        corner + 1,
        corner + 2,
        corner + 2,
        corner + 1,
        corner + 3,
      );
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aDistance', new THREE.BufferAttribute(distances, 1));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(sides, 1));
    geometry.setIndex(indices);
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
