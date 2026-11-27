import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import type { ScatterConfig, ScatterType } from '../../../Types/placement';

interface ScatterSlots {
  readonly mesh: THREE.InstancedMesh;
  readonly matrices: Float32Array;
  readonly positions: Float32Array;
  readonly slotOf: Int32Array; // instance to slot, -1 when unloaded
  readonly instanceOf: Int32Array; // slot to instance
  activeCount: number;
  dirty: boolean;
}

export default class Scatter {
  private static readonly MATRIX_SIZE = 16;

  private activeRadius: number; // m
  private readonly unloadMargin: number; // m
  private readonly minMove: number; // m
  private readonly slots: ScatterSlots[];
  private readonly cellSize: number; // m
  private readonly cellsPerAxis: number;
  private readonly cellStart: Uint32Array; // first entry of each cell, plus one end
  private readonly cellType: Uint16Array;
  private readonly cellInstance: Uint32Array;
  private lastX: number;
  private lastZ: number;
  private hasUpdated: boolean;

  public readonly meshes: THREE.InstancedMesh[];

  public constructor(types: readonly ScatterType[], config: ScatterConfig) {
    this.activeRadius = config.activeRadius;
    this.unloadMargin = config.unloadMargin;
    this.minMove = config.minMove;
    this.cellSize = Math.round(config.activeRadius * 0.5);
    this.cellsPerAxis = Math.ceil(TERRAIN.width / this.cellSize) + 1;
    this.lastX = 0;
    this.lastZ = 0;
    this.hasUpdated = false;

    this.slots = types.map((type) => {
      const count = type.positions.length / 2;
      const mesh = new THREE.InstancedMesh(type.geometry, type.material, count);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return {
        mesh,
        matrices: type.matrices,
        positions: type.positions,
        slotOf: new Int32Array(count).fill(-1),
        instanceOf: new Int32Array(count),
        activeCount: 0,
        dirty: false,
      };
    });
    this.meshes = this.slots.map((slots) => slots.mesh);

    const cellCount = this.cellsPerAxis * this.cellsPerAxis;
    const total = this.slots.reduce((sum, s) => sum + s.slotOf.length, 0);
    this.cellStart = new Uint32Array(cellCount + 1);
    this.cellType = new Uint16Array(total);
    this.cellInstance = new Uint32Array(total);
    this.buildGrid();
  }

  public update(x: number, z: number): void {
    const moveX = x - this.lastX;
    const moveZ = z - this.lastZ;
    const minMove = this.minMove;
    if (this.hasUpdated && moveX * moveX + moveZ * moveZ < minMove * minMove) {
      return;
    }
    this.hasUpdated = true;
    this.lastX = x;
    this.lastZ = z;

    this.unloadFar(x, z);
    this.loadNear(x, z);
    this.flush();
  }

  public get totalCount(): number {
    return this.slots.reduce((sum, slots) => sum + slots.slotOf.length, 0);
  }

  public get activeCount(): number {
    return this.slots.reduce((sum, slots) => sum + slots.activeCount, 0);
  }

  public setActiveRadius(radius: number): void {
    this.activeRadius = radius;
  }

  public destroy(): void {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
    }
  }

  private buildGrid(): void {
    const counts = new Uint32Array(this.cellStart.length);
    this.forEachInstance((cell) => {
      counts[cell + 1] = (counts[cell + 1] ?? 0) + 1;
    });
    for (let cell = 1; cell < counts.length; cell++) {
      this.cellStart[cell] =
        (this.cellStart[cell - 1] ?? 0) + (counts[cell] ?? 0);
    }
    const fill = this.cellStart.slice(0, -1);
    this.forEachInstance((cell, type, instance) => {
      const entry = fill[cell] ?? 0;
      this.cellType[entry] = type;
      this.cellInstance[entry] = instance;
      fill[cell] = entry + 1;
    });
  }

  private forEachInstance(
    visit: (cell: number, type: number, instance: number) => void,
  ): void {
    this.slots.forEach((slots, type) => {
      for (let instance = 0; instance < slots.slotOf.length; instance++) {
        const x = slots.positions[instance * 2] ?? 0;
        const z = slots.positions[instance * 2 + 1] ?? 0;
        visit(
          this.cellOf(this.cellIndex(x), this.cellIndex(z)),
          type,
          instance,
        );
      }
    });
  }

  private cellIndex(coordinate: number): number {
    const index = Math.floor((coordinate + TERRAIN.width / 2) / this.cellSize);
    return THREE.MathUtils.clamp(index, 0, this.cellsPerAxis - 1);
  }

  private cellOf(col: number, row: number): number {
    return row * this.cellsPerAxis + col;
  }

  private unloadFar(x: number, z: number): void {
    const { activeRadius, unloadMargin } = this;
    const unloadSq = activeRadius * activeRadius + unloadMargin * unloadMargin;
    for (const slots of this.slots) {
      let slot = 0;
      while (slot < slots.activeCount) {
        const instance = slots.instanceOf[slot] ?? 0;
        const dx = (slots.positions[instance * 2] ?? 0) - x;
        const dz = (slots.positions[instance * 2 + 1] ?? 0) - z;
        if (dx * dx + dz * dz > unloadSq) {
          this.unload(slots, instance);
        } else {
          slot++;
        }
      }
    }
  }

  private loadNear(x: number, z: number): void {
    const { activeRadius } = this;
    const activeSq = activeRadius * activeRadius;
    const range = Math.ceil(activeRadius / this.cellSize) + 1;
    const playerCol = this.cellIndex(x);
    const playerRow = this.cellIndex(z);
    const colStart = Math.max(0, playerCol - range);
    const colEnd = Math.min(this.cellsPerAxis - 1, playerCol + range);
    const rowStart = Math.max(0, playerRow - range);
    const rowEnd = Math.min(this.cellsPerAxis - 1, playerRow + range);

    for (let col = colStart; col <= colEnd; col++) {
      for (let row = rowStart; row <= rowEnd; row++) {
        const cell = this.cellOf(col, row);
        const end = this.cellStart[cell + 1] ?? 0;
        for (let entry = this.cellStart[cell] ?? 0; entry < end; entry++) {
          const slots = this.slots[this.cellType[entry] ?? 0];
          const instance = this.cellInstance[entry] ?? 0;
          if (slots?.slotOf[instance] !== -1) continue;
          const dx = (slots.positions[instance * 2] ?? 0) - x;
          const dz = (slots.positions[instance * 2 + 1] ?? 0) - z;
          if (dx * dx + dz * dz < activeSq) this.load(slots, instance);
        }
      }
    }
  }

  private load(slots: ScatterSlots, instance: number): void {
    const slot = slots.activeCount;
    this.copyMatrix(slots, instance, slot);
    slots.slotOf[instance] = slot;
    slots.instanceOf[slot] = instance;
    slots.activeCount++;
    slots.dirty = true;
  }

  private unload(slots: ScatterSlots, instance: number): void {
    const slot = slots.slotOf[instance] ?? -1;
    if (slot === -1) return;

    const lastSlot = slots.activeCount - 1;
    const lastInstance = slots.instanceOf[lastSlot] ?? 0;
    if (slot !== lastSlot) {
      this.copyMatrix(slots, lastInstance, slot);
      slots.slotOf[lastInstance] = slot;
      slots.instanceOf[slot] = lastInstance;
    }
    slots.slotOf[instance] = -1;
    slots.activeCount--;
    slots.dirty = true;
  }

  private copyMatrix(
    slots: ScatterSlots,
    instance: number,
    slot: number,
  ): void {
    const size = Scatter.MATRIX_SIZE;
    slots.mesh.instanceMatrix.array.set(
      slots.matrices.subarray(instance * size, instance * size + size),
      slot * size,
    );
  }

  private flush(): void {
    for (const slots of this.slots) {
      if (!slots.dirty) continue;
      slots.dirty = false;
      const buffer = slots.mesh.instanceMatrix;
      slots.mesh.count = slots.activeCount;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, slots.activeCount * Scatter.MATRIX_SIZE);
      buffer.needsUpdate = true;
    }
  }
}
