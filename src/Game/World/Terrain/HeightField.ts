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
    const gu = (x / width + 0.5) * segments;
    const gv = (z / depth + 0.5) * segments;
    const col = this.clamp(Math.floor(gu), 0, segments - 1);
    const row = this.clamp(Math.floor(gv), 0, segments - 1);
    const fu = this.clamp(gu - col, 0, 1);
    const fv = this.clamp(gv - row, 0, 1);

    const a = this.vertex(col, row);
    const b = this.vertex(col + 1, row);
    const c = this.vertex(col, row + 1);
    const d = this.vertex(col + 1, row + 1);

    if (fu + fv <= 1) return a + (b - a) * fu + (c - a) * fv;
    return d + (b - d) * (1 - fv) + (c - d) * (1 - fu);
  }

  private buildVertices(heights: Float32Array): Float32Array {
    const { resolution, segments } = TERRAIN;
    if (heights.length !== resolution * resolution) {
      throw new Error(`Height field has ${String(heights.length)} samples`);
    }

    const out = new Float32Array(this.size * this.size);
    const scale = (resolution - 1) / segments;
    for (let row = 0; row < this.size; row++) {
      for (let col = 0; col < this.size; col++) {
        out[row * this.size + col] = this.sample(
          heights,
          col * scale,
          row * scale,
        );
      }
    }
    return out;
  }

  private sample(heights: Float32Array, u: number, v: number): number {
    const res = TERRAIN.resolution;
    const u0 = this.clamp(Math.floor(u), 0, res - 2);
    const v0 = this.clamp(Math.floor(v), 0, res - 2);
    const fu = u - u0;
    const fv = v - v0;
    const i = v0 * res + u0;

    const h00 = heights[i] ?? 0;
    const h10 = heights[i + 1] ?? 0;
    const h01 = heights[i + res] ?? 0;
    const h11 = heights[i + res + 1] ?? 0;
    return (
      (h00 * (1 - fu) + h10 * fu) * (1 - fv) + (h01 * (1 - fu) + h11 * fu) * fv
    );
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
