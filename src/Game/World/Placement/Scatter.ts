import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import type { ScatterConfig, ScatterType } from '../../../Types/placement';

interface ScatterBatch {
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
  private readonly batches: ScatterBatch[];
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

    this.batches = types.map((type) => Scatter.createBatch(type));
    this.meshes = this.batches.map((batch) => batch.mesh);

    const cellCount = this.cellsPerAxis * this.cellsPerAxis;
    this.cellStart = new Uint32Array(cellCount + 1);
    this.cellType = new Uint16Array(this.totalCount);
    this.cellInstance = new Uint32Array(this.totalCount);
    this.setGrid();
  }

  public get totalCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.slotOf.length, 0);
  }

  public get activeCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.activeCount, 0);
  }

  public setActiveRadius(radius: number): void {
    this.activeRadius = radius;
    this.hasUpdated = false;
  }

  public update(x: number, z: number): void {
    const moveX = x - this.lastX;
    const moveZ = z - this.lastZ;
    const { minMove } = this;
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

  public destroy(): void {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      mesh.dispose();
    }
  }

  private static createBatch(type: ScatterType): ScatterBatch {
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
  }

  private setGrid(): void {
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
    this.batches.forEach((batch, type) => {
      for (let instance = 0; instance < batch.slotOf.length; instance++) {
        const x = batch.positions[instance * 2] ?? 0;
        const z = batch.positions[instance * 2 + 1] ?? 0;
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
    for (const batch of this.batches) {
      let slot = 0;
      while (slot < batch.activeCount) {
        const instance = batch.instanceOf[slot] ?? 0;
        const dx = (batch.positions[instance * 2] ?? 0) - x;
        const dz = (batch.positions[instance * 2 + 1] ?? 0) - z;
        if (dx * dx + dz * dz > unloadSq) {
          this.unload(batch, instance);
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
          const batch = this.batches[this.cellType[entry] ?? 0];
          const instance = this.cellInstance[entry] ?? 0;
          if (batch?.slotOf[instance] !== -1) continue;
          const dx = (batch.positions[instance * 2] ?? 0) - x;
          const dz = (batch.positions[instance * 2 + 1] ?? 0) - z;
          if (dx * dx + dz * dz < activeSq) this.load(batch, instance);
        }
      }
    }
  }

  private load(batch: ScatterBatch, instance: number): void {
    const slot = batch.activeCount;
    this.copyMatrix(batch, instance, slot);
    batch.slotOf[instance] = slot;
    batch.instanceOf[slot] = instance;
    batch.activeCount++;
    batch.dirty = true;
  }

  private unload(batch: ScatterBatch, instance: number): void {
    const slot = batch.slotOf[instance] ?? -1;
    if (slot === -1) return;

    const lastSlot = batch.activeCount - 1;
    const lastInstance = batch.instanceOf[lastSlot] ?? 0;
    if (slot !== lastSlot) {
      this.copyMatrix(batch, lastInstance, slot);
      batch.slotOf[lastInstance] = slot;
      batch.instanceOf[slot] = lastInstance;
    }
    batch.slotOf[instance] = -1;
    batch.activeCount--;
    batch.dirty = true;
  }

  private copyMatrix(
    batch: ScatterBatch,
    instance: number,
    slot: number,
  ): void {
    const size = Scatter.MATRIX_SIZE;
    batch.mesh.instanceMatrix.array.set(
      batch.matrices.subarray(instance * size, instance * size + size),
      slot * size,
    );
  }

  private flush(): void {
    for (const batch of this.batches) {
      if (!batch.dirty) continue;
      batch.dirty = false;
      const buffer = batch.mesh.instanceMatrix;
      batch.mesh.count = batch.activeCount;
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, batch.activeCount * Scatter.MATRIX_SIZE);
      buffer.needsUpdate = true;
    }
  }
}
