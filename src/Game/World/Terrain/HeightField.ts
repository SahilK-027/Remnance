import { TERRAIN } from '../../../Config/terrain';

export default class HeightField {
  private readonly vertices: Float32Array;

  public readonly size: number;

  public constructor(buffer: ArrayBuffer) {
    this.size = TERRAIN.segments + 1;
    this.vertices = this.buildVertices(new Float32Array(buffer));
  }

  public vertex(col: number, row: number): number {
    return this.vertices[row * this.size + col] ?? 0;
  }

  public getHeight(x: number, z: number): number {
    const { segments, width, depth } = TERRAIN;
    const gridCol = (x / width + 0.5) * segments;
    const gridRow = (z / depth + 0.5) * segments;
    const col = this.clamp(Math.floor(gridCol), 0, segments - 1);
    const row = this.clamp(Math.floor(gridRow), 0, segments - 1);
    const alongCol = this.clamp(gridCol - col, 0, 1);
    const alongRow = this.clamp(gridRow - row, 0, 1);

    const topLeft = this.vertex(col, row);
    const topRight = this.vertex(col + 1, row);
    const bottomLeft = this.vertex(col, row + 1);
    const bottomRight = this.vertex(col + 1, row + 1);

    if (alongCol + alongRow <= 1) {
      return (
        topLeft +
        (topRight - topLeft) * alongCol +
        (bottomLeft - topLeft) * alongRow
      );
    }
    return (
      bottomRight +
      (topRight - bottomRight) * (1 - alongRow) +
      (bottomLeft - bottomRight) * (1 - alongCol)
    );
  }

  private buildVertices(heights: Float32Array): Float32Array {
    const { resolution, segments } = TERRAIN;
    if (heights.length !== resolution * resolution) {
      throw new Error(`Height field has ${String(heights.length)} samples`);
    }

    const vertices = new Float32Array(this.size * this.size);
    const scale = (resolution - 1) / segments;
    for (let row = 0; row < this.size; row++) {
      for (let col = 0; col < this.size; col++) {
        vertices[row * this.size + col] = this.sample(
          heights,
          col * scale,
          row * scale,
        );
      }
    }
    return vertices;
  }

  private sample(heights: Float32Array, col: number, row: number): number {
    const resolution = TERRAIN.resolution;
    const leftCol = this.clamp(Math.floor(col), 0, resolution - 2);
    const topRow = this.clamp(Math.floor(row), 0, resolution - 2);
    const alongCol = col - leftCol;
    const alongRow = row - topRow;
    const topLeftIndex = topRow * resolution + leftCol;

    const topLeft = heights[topLeftIndex] ?? 0;
    const topRight = heights[topLeftIndex + 1] ?? 0;
    const bottomLeft = heights[topLeftIndex + resolution] ?? 0;
    const bottomRight = heights[topLeftIndex + resolution + 1] ?? 0;
    const top = topLeft * (1 - alongCol) + topRight * alongCol;
    const bottom = bottomLeft * (1 - alongCol) + bottomRight * alongCol;
    return top * (1 - alongRow) + bottom * alongRow;
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
