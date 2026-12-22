import { TERRAIN } from '../../../Config/terrain';

export default class WaterFinder {
  private static readonly CELLS = 256; // per side of the map

  private readonly wet: Uint8Array; // 1 where any bed vertex in the cell or on its edge is under the level

  public constructor(heights: Float32Array, size: number, level: number) {
    this.wet = WaterFinder.findWet(heights, size, level);
  }

  public isNear(x: number, z: number, reach: number): boolean {
    const { width, depth } = TERRAIN;
    const cells = WaterFinder.CELLS;
    const x0 = Math.floor(((x - reach) / width + 0.5) * cells);
    const x1 = Math.floor(((x + reach) / width + 0.5) * cells);
    const z0 = Math.floor(((z - reach) / depth + 0.5) * cells);
    const z1 = Math.floor(((z + reach) / depth + 0.5) * cells);
    if (x0 < 0 || z0 < 0 || x1 >= cells || z1 >= cells) return true;
    for (let row = z0; row <= z1; row++) {
      for (let col = x0; col <= x1; col++) {
        if (this.wet[row * cells + col]) return true;
      }
    }
    return false;
  }

  private static findWet(
    heights: Float32Array,
    size: number,
    level: number,
  ): Uint8Array {
    const cells = WaterFinder.CELLS;
    const wet = new Uint8Array(cells * cells);
    const share = cells / (size - 1);
    const first = (vertex: number): number =>
      Math.max(0, Math.ceil(vertex * share) - 1);
    const last = (vertex: number): number =>
      Math.min(cells - 1, Math.floor(vertex * share));
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if ((heights[row * size + col] ?? 0) >= level) continue;
        for (let cellRow = first(row); cellRow <= last(row); cellRow++) {
          for (let cellCol = first(col); cellCol <= last(col); cellCol++) {
            wet[cellRow * cells + cellCol] = 1;
          }
        }
      }
    }
    return wet;
  }
}
