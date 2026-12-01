import * as THREE from 'three';

export default class InstanceBatch {
  private static readonly MATRIX_SIZE = 16;

  private readonly matrices: Float32Array; // 16 per instance
  private readonly slotOf: Int32Array; // instance to slot, -1 when unloaded
  private readonly instanceOf: Int32Array; // slot to instance
  private readonly attributes: THREE.InstancedBufferAttribute[]; // attributeSize floats per slot each
  private readonly attributeSize: number;
  private loadedCount: number;
  private dirty: boolean;

  public readonly mesh: THREE.InstancedMesh;

  public constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    matrices: Float32Array,
    attributeNames: readonly string[] = [],
    attributeSize = 1,
  ) {
    const count = matrices.length / InstanceBatch.MATRIX_SIZE;
    this.matrices = matrices;
    this.slotOf = new Int32Array(count).fill(-1);
    this.instanceOf = new Int32Array(count);
    this.attributeSize = attributeSize;
    this.loadedCount = 0;
    this.dirty = false;
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.attributes = attributeNames.map((name) => {
      const attribute = new THREE.InstancedBufferAttribute(
        new Float32Array(count * attributeSize),
        attributeSize,
      );
      geometry.setAttribute(name, attribute);
      return attribute;
    });
  }

  public get totalCount(): number {
    return this.slotOf.length;
  }

  public get activeCount(): number {
    return this.loadedCount;
  }

  public isLoaded(instance: number): boolean {
    return this.slotOf[instance] !== -1;
  }

  public instanceAt(slot: number): number {
    return this.instanceOf[slot] ?? 0;
  }

  public setValue(
    instance: number,
    attribute: number,
    value: number,
    component = 0,
  ): void {
    const slot = this.slotOf[instance] ?? -1;
    const target = this.attributes[attribute];
    if (slot === -1 || !target) return;

    target.array[slot * this.attributeSize + component] = value;
    this.dirty = true;
  }

  public load(instance: number): void {
    if (this.isLoaded(instance)) return;

    const slot = this.loadedCount;
    this.copyMatrix(instance, slot);
    this.slotOf[instance] = slot;
    this.instanceOf[slot] = instance;
    this.loadedCount++;
    this.dirty = true;
  }

  public unload(instance: number): void {
    const slot = this.slotOf[instance] ?? -1;
    if (slot === -1) return;

    const lastSlot = this.loadedCount - 1;
    const lastInstance = this.instanceOf[lastSlot] ?? 0;
    if (slot !== lastSlot) {
      this.copyMatrix(lastInstance, slot);
      const size = this.attributeSize;
      for (const attribute of this.attributes) {
        attribute.array.copyWithin(
          slot * size,
          lastSlot * size,
          lastSlot * size + size,
        );
      }
      this.slotOf[lastInstance] = slot;
      this.instanceOf[slot] = lastInstance;
    }
    this.slotOf[instance] = -1;
    this.loadedCount--;
    this.dirty = true;
  }

  public flush(): void {
    if (!this.dirty) return;

    this.dirty = false;
    const buffer = this.mesh.instanceMatrix;
    this.mesh.count = this.loadedCount;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, this.loadedCount * InstanceBatch.MATRIX_SIZE);
    buffer.needsUpdate = true;
    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.loadedCount * this.attributeSize);
      attribute.needsUpdate = true;
    }
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }

  private copyMatrix(instance: number, slot: number): void {
    const size = InstanceBatch.MATRIX_SIZE;
    this.mesh.instanceMatrix.array.set(
      this.matrices.subarray(instance * size, instance * size + size),
      slot * size,
    );
  }
}
