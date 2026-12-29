import * as THREE from 'three';

export default class ThrownPool {
  private static readonly FIELDS = ['aStart', 'aMotion', 'aShape', 'aForce'];
  private static readonly STRIDE = 20;
  private static readonly BIRTH = 3;
  private static readonly DEAD_BIRTH = -1e4;

  private readonly most: number;
  private readonly clock: THREE.IUniform<number>;
  private readonly buffer: THREE.InstancedInterleavedBuffer;
  private next: number;
  private until: number; // when the last piece in the air or on the ground is gone
  private from: number; // slots written since the last frame
  private to: number;

  public readonly geometry: THREE.InstancedBufferGeometry;

  public constructor(
    most: number,
    shape: THREE.BufferGeometry,
    clock: THREE.IUniform<number>,
  ) {
    this.most = most;
    this.clock = clock;
    this.next = 0;
    this.until = -1;
    this.from = most;
    this.to = 0;
    this.buffer = new THREE.InstancedInterleavedBuffer(
      new Float32Array(most * ThrownPool.STRIDE),
      ThrownPool.STRIDE,
    );
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < most; i++)
      this.buffer.array[i * ThrownPool.STRIDE + ThrownPool.BIRTH] =
        ThrownPool.DEAD_BIRTH;
    this.geometry = this.createGeometry(shape);
  }

  public write(life: number, values: readonly number[]): void {
    const slot = this.next;
    this.next = (slot + 1) % this.most;
    this.buffer.array.set(values, slot * ThrownPool.STRIDE);
    this.until = Math.max(this.until, this.clock.value + life);
    this.from = Math.min(this.from, slot);
    this.to = Math.max(this.to, slot + 1);
  }

  public update(mesh: THREE.Mesh): void {
    mesh.visible = this.clock.value < this.until;
    if (!mesh.visible || this.from >= this.to) return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(
      this.from * ThrownPool.STRIDE,
      (this.to - this.from) * ThrownPool.STRIDE,
    );
    this.buffer.needsUpdate = true;
    this.from = this.most;
    this.to = 0;
  }

  public destroy(): void {
    this.geometry.dispose();
  }

  private createGeometry(
    shape: THREE.BufferGeometry,
  ): THREE.InstancedBufferGeometry {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = shape.index;
    for (const [name, attribute] of Object.entries(shape.attributes))
      geometry.setAttribute(name, attribute);
    [...ThrownPool.FIELDS, 'aTint'].forEach((name, i) => {
      geometry.setAttribute(
        name,
        new THREE.InterleavedBufferAttribute(this.buffer, 4, i * 4),
      );
    });
    geometry.instanceCount = this.most;
    return geometry;
  }
}
