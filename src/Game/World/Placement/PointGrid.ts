import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';

export default class PointGrid {
  private readonly positions: Float32Array; // x, z per point
  private readonly cellSize: number; // m
  private readonly cellsPerAxis: number;
  private readonly cellStart: Uint32Array; // first entry of each cell, plus one end
  private readonly entries: Uint32Array; // point indices, cell after cell

  public constructor(positions: Float32Array, cellSize: number) {
    this.positions = positions;
    this.cellSize = cellSize;
    this.cellsPerAxis = Math.ceil(TERRAIN.width / cellSize) + 1;
    this.cellStart = new Uint32Array(this.cellsPerAxis * this.cellsPerAxis + 1);
    this.entries = new Uint32Array(positions.length / 2);
    this.setCells();
  }

  public forEachNear(
    x: number,
    z: number,
    radius: number,
    visit: (index: number) => void,
  ): void {
    const radiusSq = radius * radius;
    const range = Math.ceil(radius / this.cellSize) + 1;
    const centerCol = this.cellIndex(x);
    const centerRow = this.cellIndex(z);
    const colEnd = Math.min(this.cellsPerAxis - 1, centerCol + range);
    const rowEnd = Math.min(this.cellsPerAxis - 1, centerRow + range);

    for (let col = Math.max(0, centerCol - range); col <= colEnd; col++) {
      for (let row = Math.max(0, centerRow - range); row <= rowEnd; row++) {
        const cell = this.cellOf(col, row);
        const end = this.cellStart[cell + 1] ?? 0;
        for (let entry = this.cellStart[cell] ?? 0; entry < end; entry++) {
          const index = this.entries[entry] ?? 0;
          const dx = (this.positions[index * 2] ?? 0) - x;
          const dz = (this.positions[index * 2 + 1] ?? 0) - z;
          if (dx * dx + dz * dz < radiusSq) visit(index);
        }
      }
    }
  }

  private setCells(): void {
    const pointCount = this.entries.length;
    const cells = new Uint32Array(pointCount);
    for (let index = 0; index < pointCount; index++) {
      const cell = this.cellOf(
        this.cellIndex(this.positions[index * 2] ?? 0),
        this.cellIndex(this.positions[index * 2 + 1] ?? 0),
      );
      cells[index] = cell;
      this.cellStart[cell + 1] = (this.cellStart[cell + 1] ?? 0) + 1;
    }
    for (let cell = 1; cell < this.cellStart.length; cell++) {
      this.cellStart[cell] =
        (this.cellStart[cell] ?? 0) + (this.cellStart[cell - 1] ?? 0);
    }
    const fill = this.cellStart.slice(0, -1);
    for (let index = 0; index < pointCount; index++) {
      const cell = cells[index] ?? 0;
      const entry = fill[cell] ?? 0;
      this.entries[entry] = index;
      fill[cell] = entry + 1;
    }
  }

  private cellIndex(coordinate: number): number {
    const index = Math.floor((coordinate + TERRAIN.width / 2) / this.cellSize);
    return THREE.MathUtils.clamp(index, 0, this.cellsPerAxis - 1);
  }

  private cellOf(col: number, row: number): number {
    return row * this.cellsPerAxis + col;
  }
}
