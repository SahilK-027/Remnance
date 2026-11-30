import { TERRAIN } from '../../../Config/terrain';

export default class DeepForestGate {
  private static readonly FOOTPRINT_CELLS = 2; // the lookup's own cell plus the bilinear footprint

  private readonly size: number;
  private readonly cellSize: number; // m
  private readonly threshold: number; // byte value of forest cover blue
  private readonly nearest: Uint8Array; // max deep forest within reach of each cell

  public constructor(
    forestCover: Uint8Array,
    size: number,
    reach: number,
    threshold: number,
  ) {
    this.size = size;
    this.cellSize = TERRAIN.width / size;
    this.threshold = Math.floor(threshold * 255);
    const radius =
      Math.ceil(reach / this.cellSize) + DeepForestGate.FOOTPRINT_CELLS;
    const deep = new Uint8Array(size * size);
    for (let i = 0; i < deep.length; i++) deep[i] = forestCover[i * 4 + 2] ?? 0;
    const rows = new Uint8Array(size * size);
    this.nearest = new Uint8Array(size * size);
    for (let z = 0; z < size; z++) {
      DeepForestGate.slidingMax(deep, rows, z * size, 1, size, radius);
    }
    for (let x = 0; x < size; x++) {
      DeepForestGate.slidingMax(rows, this.nearest, x, size, size, radius);
    }
  }

  public isNear(x: number, z: number): boolean {
    const half = TERRAIN.width / 2;
    const last = this.size - 1;
    const cellX = Math.max(
      0,
      Math.min(last, Math.floor((x + half) / this.cellSize)),
    );
    const cellZ = Math.max(
      0,
      Math.min(last, Math.floor((z + half) / this.cellSize)),
    );
    return (this.nearest[cellZ * this.size + cellX] ?? 0) >= this.threshold;
  }

  private static slidingMax(
    source: Uint8Array,
    target: Uint8Array,
    start: number,
    stride: number,
    count: number,
    radius: number,
  ): void {
    const queue = new Int32Array(count);
    let head = 0;
    let tail = 0;
    let next = 0;
    for (let i = 0; i < count; i++) {
      for (; next < count && next <= i + radius; next++) {
        const value = source[start + next * stride] ?? 0;
        while (
          tail > head &&
          (source[start + (queue[tail - 1] ?? 0) * stride] ?? 0) <= value
        ) {
          tail--;
        }
        queue[tail++] = next;
      }
      while ((queue[head] ?? 0) < i - radius) head++;
      target[start + i * stride] =
        source[start + (queue[head] ?? 0) * stride] ?? 0;
    }
  }
}
