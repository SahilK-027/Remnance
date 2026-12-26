import * as THREE from 'three';
import type InstanceView from './InstanceView';

export default class InstanceBatch {
  private static readonly MATRIX_SIZE = 16;
  private static readonly VIEW_SLACK = 6; // extra kept round the view, so small turns need no new order
  private static readonly SHADOW_SLACK = 3;
  private static readonly SWAY_MARGIN = 1; // how far wind can carry a plant past its still shape

  private readonly matrices: Float32Array;
  private readonly slotOf: Int32Array; // instance to slot, -1 when unloaded
  private readonly instanceOf: Int32Array;
  private readonly attributes: THREE.InstancedBufferAttribute[]; // attributeSize floats per slot each
  private readonly attributeSize: number;
  private spheres: Float32Array | null; // x, y, z, radius per instance, null until the first arrange
  private loadedCount: number;
  private shadowCount: number; // leading slots that can cast a visible shadow
  private drawnCount: number; // leading slots in view, casters included
  private arranged: boolean; // false when the slots need a new order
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
    this.spheres = null;
    this.loadedCount = 0;
    this.shadowCount = 0;
    this.drawnCount = 0;
    this.arranged = false;
    this.dirty = false;
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.onBeforeShadow = (): void => {
      this.mesh.count = this.shadowCount;
    };
    this.mesh.onAfterShadow = (): void => {
      this.mesh.count = this.drawnCount;
    };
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
    this.drawAll();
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
    this.drawAll();
  }

  public arrange(view: InstanceView, hidesUnseen: boolean): void {
    this.spheres ??= this.boundInstances();
    if (this.arranged && !this.isMissingAny(view)) return;

    const { spheres } = this;
    const { castShadow } = this.mesh;
    let casters = 0;
    let end = this.loadedCount;
    let slot = 0;
    while (slot < end) {
      const instance = this.instanceAt(slot);
      if (
        castShadow &&
        view.canCastShadow(spheres, instance, InstanceBatch.SHADOW_SLACK)
      ) {
        this.swap(slot, casters);
        casters++;
        slot++;
      } else if (
        !hidesUnseen ||
        view.sees(spheres, instance, InstanceBatch.VIEW_SLACK)
      ) {
        slot++;
      } else {
        end--;
        this.swap(slot, end);
      }
    }
    this.arranged = true;
    this.shadowCount = casters;
    this.drawnCount = end;
    this.dirty = true;
  }

  public flush(): void {
    if (!this.dirty) return;

    this.dirty = false;
    const buffer = this.mesh.instanceMatrix;
    this.mesh.count = this.drawnCount;
    buffer.clearUpdateRanges();
    buffer.addUpdateRange(0, this.drawnCount * InstanceBatch.MATRIX_SIZE);
    buffer.needsUpdate = true;
    for (const attribute of this.attributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.drawnCount * this.attributeSize);
      attribute.needsUpdate = true;
    }
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }

  private drawAll(): void {
    this.shadowCount = this.loadedCount;
    this.drawnCount = this.loadedCount;
    this.arranged = false;
    this.dirty = true;
  }

  private isMissingAny(view: InstanceView): boolean {
    const { spheres } = this;
    if (!spheres) return false;
    if (this.mesh.castShadow) {
      for (let slot = this.shadowCount; slot < this.loadedCount; slot++) {
        if (view.canCastShadow(spheres, this.instanceAt(slot), 0)) return true;
      }
    }
    for (let slot = this.drawnCount; slot < this.loadedCount; slot++) {
      if (view.sees(spheres, this.instanceAt(slot), 0)) return true;
    }
    return false;
  }

  private swap(first: number, second: number): void {
    if (first === second) return;
    const firstInstance = this.instanceAt(first);
    const secondInstance = this.instanceAt(second);
    this.copyMatrix(firstInstance, second);
    this.copyMatrix(secondInstance, first);
    this.instanceOf[first] = secondInstance;
    this.instanceOf[second] = firstInstance;
    this.slotOf[firstInstance] = second;
    this.slotOf[secondInstance] = first;
    const size = this.attributeSize;
    for (const { array } of this.attributes) {
      for (let component = 0; component < size; component++) {
        const kept = array[first * size + component] ?? 0;
        array[first * size + component] = array[second * size + component] ?? 0;
        array[second * size + component] = kept;
      }
    }
  }

  private boundInstances(): Float32Array {
    const { geometry } = this.mesh;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const spheres = new Float32Array(this.totalCount * 4);
    const matrix = new THREE.Matrix4();
    const sphere = new THREE.Sphere();
    for (let instance = 0; instance < this.totalCount; instance++) {
      matrix.fromArray(this.matrices, instance * InstanceBatch.MATRIX_SIZE);
      if (geometry.boundingSphere)
        sphere.copy(geometry.boundingSphere).applyMatrix4(matrix);
      sphere.center.toArray(spheres, instance * 4);
      spheres[instance * 4 + 3] = sphere.radius + InstanceBatch.SWAY_MARGIN;
    }
    return spheres;
  }

  private copyMatrix(instance: number, slot: number): void {
    const size = InstanceBatch.MATRIX_SIZE;
    this.mesh.instanceMatrix.array.set(
      this.matrices.subarray(instance * size, instance * size + size),
      slot * size,
    );
  }
}
