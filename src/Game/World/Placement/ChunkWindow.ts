import * as THREE from 'three';
import type { ChunkGrid } from '../../../Types/shallows';

export default class ChunkWindow {
  private static readonly MATRIX_SIZE = 16;

  private readonly grid: ChunkGrid;
  private readonly sorted: Float32Array; // matrices counting-sorted by chunk
  private readonly start: Uint32Array; // first sorted instance per chunk, plus the end
  private centerX: number;
  private centerZ: number;

  public readonly mesh: THREE.InstancedMesh;

  public constructor(
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    matrices: Float32Array,
    grid: ChunkGrid,
  ) {
    this.grid = grid;
    const size = ChunkWindow.MATRIX_SIZE;
    const count = matrices.length / size;
    const chunks = grid.perSide * grid.perSide;
    const chunkOf = new Uint32Array(count);
    this.start = new Uint32Array(chunks + 1);
    for (let i = 0; i < count; i++) {
      const chunk = this.chunkAt(
        matrices[i * size + 12] ?? 0,
        matrices[i * size + 14] ?? 0,
      );
      chunkOf[i] = chunk;
      this.start[chunk + 1] = (this.start[chunk + 1] ?? 0) + 1;
    }
    for (let chunk = 0; chunk < chunks; chunk++) {
      this.start[chunk + 1] =
        (this.start[chunk + 1] ?? 0) + (this.start[chunk] ?? 0);
    }
    const cursor = this.start.slice(0, chunks);
    this.sorted = new Float32Array(count * size);
    for (let i = 0; i < count; i++) {
      const chunk = chunkOf[i] ?? 0;
      const slot = cursor[chunk] ?? 0;
      cursor[chunk] = slot + 1;
      this.sorted.set(
        matrices.subarray(i * size, i * size + size),
        slot * size,
      );
    }

    this.mesh = new THREE.InstancedMesh(
      geometry,
      material,
      Math.max(1, this.capacity()),
    );
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.centerX = -1;
    this.centerZ = -1;
  }

  public get total(): number {
    return this.sorted.length / ChunkWindow.MATRIX_SIZE;
  }

  public setCenter(x: number, z: number): void {
    const { perSide, reach, size, half } = this.grid;
    const column = ChunkWindow.cell(x, size, half, perSide);
    const row = ChunkWindow.cell(z, size, half, perSide);
    if (column === this.centerX && row === this.centerZ) return;
    this.centerX = column;
    this.centerZ = row;

    const output = this.mesh.instanceMatrix.array as Float32Array;
    const matrixSize = ChunkWindow.MATRIX_SIZE;
    const first = Math.max(0, column - reach);
    const last = Math.min(perSide - 1, column + reach);
    let filled = 0;
    for (
      let line = Math.max(0, row - reach);
      line <= Math.min(perSide - 1, row + reach);
      line++
    ) {
      const from = this.start[line * perSide + first] ?? 0;
      const to = this.start[line * perSide + last + 1] ?? 0;
      if (to <= from) continue;
      output.set(
        this.sorted.subarray(from * matrixSize, to * matrixSize),
        filled * matrixSize,
      );
      filled += to - from;
    }
    this.mesh.count = filled;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  public destroy(): void {
    this.mesh.dispose();
    this.mesh.removeFromParent();
  }

  private chunkAt(x: number, z: number): number {
    const { perSide, size, half } = this.grid;
    return (
      ChunkWindow.cell(z, size, half, perSide) * perSide +
      ChunkWindow.cell(x, size, half, perSide)
    );
  }

  private capacity(): number {
    const { perSide, reach } = this.grid;
    let largest = 0;
    for (let row = 0; row < perSide; row++) {
      for (let column = 0; column < perSide; column++) {
        const first = Math.max(0, column - reach);
        const last = Math.min(perSide - 1, column + reach);
        let sum = 0;
        for (
          let line = Math.max(0, row - reach);
          line <= Math.min(perSide - 1, row + reach);
          line++
        ) {
          sum +=
            (this.start[line * perSide + last + 1] ?? 0) -
            (this.start[line * perSide + first] ?? 0);
        }
        largest = Math.max(largest, sum);
      }
    }
    return largest;
  }

  private static cell(
    value: number,
    size: number,
    half: number,
    perSide: number,
  ): number {
    return Math.min(
      perSide - 1,
      Math.max(0, Math.floor((value + half) / size)),
    );
  }
}
