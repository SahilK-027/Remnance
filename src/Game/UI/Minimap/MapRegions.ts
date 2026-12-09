import { TERRAIN } from '../../../Config/terrain';

export default class MapRegions {
  private static readonly HEADER_WORDS = 3;
  private static readonly VERSION = 1;

  private readonly ids: Int8Array; // region id per grid point, row 0 at z = -half
  private readonly open: Uint8Array; // 1 per open region id

  public readonly size: number; // grid points per side
  public readonly idBytes: Uint8Array; // the same ids as bytes, for a texture

  public readonly ends: Float32Array; // x1, z1, x2, z2 per border segment
  public readonly pairs: Int8Array; // regions a, b per segment, -1 -1 on the outer ring

  public constructor(buffer: ArrayBuffer) {
    const [version, size, count] = Array.from(
      new Uint32Array(buffer, 0, MapRegions.HEADER_WORDS),
    );
    if (version !== MapRegions.VERSION) {
      throw new Error(`Map regions version ${String(version)}`);
    }
    this.size = size ?? 0;
    const segments = count ?? 0;
    let offset = MapRegions.HEADER_WORDS * 4;
    this.ids = new Int8Array(buffer, offset, this.size * this.size);
    this.idBytes = new Uint8Array(buffer, offset, this.size * this.size);
    offset += Math.ceil((this.size * this.size) / 4) * 4;
    this.ends = new Float32Array(buffer, offset, segments * 4);
    offset += segments * 16;
    this.pairs = new Int8Array(buffer, offset, segments * 2);
    this.open = new Uint8Array(128);
  }

  public setOpen(regions: readonly number[]): void {
    this.open.fill(0);
    for (const region of regions) this.open[region] = 1;
  }

  public isOpen(region: number): boolean {
    return this.open[region] === 1;
  }

  public visibility(x: number, z: number): number {
    const last = this.size - 1;
    const gridX = (x / TERRAIN.width + 0.5) * last;
    const gridZ = (z / TERRAIN.depth + 0.5) * last;
    const col = Math.max(0, Math.min(last - 1, Math.floor(gridX)));
    const row = Math.max(0, Math.min(last - 1, Math.floor(gridZ)));
    const alongX = Math.min(1, Math.max(0, gridX - col));
    const alongZ = Math.min(1, Math.max(0, gridZ - row));
    const index = row * this.size + col;
    const topLeft = this.openAt(index);
    const topRight = this.openAt(index + 1);
    const bottomLeft = this.openAt(index + this.size);
    const bottomRight = this.openAt(index + this.size + 1);
    if (
      topLeft === topRight &&
      topLeft === bottomLeft &&
      topLeft === bottomRight
    )
      return topLeft;
    const blend =
      (topLeft * (1 - alongX) + topRight * alongX) * (1 - alongZ) +
      (bottomLeft * (1 - alongX) + bottomRight * alongX) * alongZ;
    const share = Math.min(1, Math.max(0, (blend - 0.25) / 0.5));
    return share * share * (3 - 2 * share);
  }

  public regionAt(x: number, z: number): number {
    const last = this.size - 1;
    const col = Math.round((x / TERRAIN.width + 0.5) * last);
    const row = Math.round((z / TERRAIN.depth + 0.5) * last);
    return (
      this.ids[
        Math.max(0, Math.min(last, row)) * this.size +
          Math.max(0, Math.min(last, col))
      ] ?? -1
    );
  }

  private openAt(index: number): number {
    return this.open[this.ids[index] ?? 0] ?? 0;
  }
}
