import { REGIONS } from '../../../Config/regions';
import type {
  RegionPair,
  RegionPoint,
  RegionSegments,
} from '../../../Types/regions';

export default class Regions {
  private static readonly HEADER_WORDS = 7;
  private static readonly CENTIMETRES = 0.01;

  private readonly distance: Uint16Array; // cm to the nearest border, per grid point
  private readonly distanceSize: number; // grid points per side
  private readonly distanceStep: number; // m between grid points
  private readonly half: number; // m, the grid covers minus half to half

  public readonly count: number;
  public readonly seeds: readonly RegionPoint[]; // shrine-side centre of each region
  public readonly starts: readonly RegionPoint[]; // fresh-start spot of each region
  public readonly pairs: readonly RegionPair[];
  public readonly adjacency: readonly (readonly number[])[]; // regions sharing a border with each region, in border-trace order
  public readonly segments: RegionSegments;

  public constructor(buffer: ArrayBuffer) {
    const header = new Uint32Array(buffer, 0, 5);
    const [version, regionCount, pairCount, segmentCount, size] =
      Array.from(header);
    if (version !== REGIONS.version) {
      throw new Error(`Regions version ${String(version)}`);
    }
    const extent = new Float32Array(buffer, 20, 2);
    this.half = extent[0] ?? 0;
    this.distanceStep = extent[1] ?? 1;
    this.count = regionCount ?? 0;
    this.distanceSize = size ?? 0;

    let offset = Regions.HEADER_WORDS * 4;
    const floats = (length: number): Float32Array => {
      const view = new Float32Array(buffer, offset, length);
      offset += length * 4;
      return view;
    };
    const bytes = (length: number): Uint8Array => {
      const view = new Uint8Array(buffer, offset, length);
      offset += Math.ceil(length / 4) * 4;
      return view;
    };
    const points = (values: Float32Array): RegionPoint[] => {
      const list: RegionPoint[] = [];
      for (let i = 0; i < values.length; i += 2) {
        list.push({ x: values[i] ?? 0, z: values[i + 1] ?? 0 });
      }
      return list;
    };

    this.seeds = points(floats(this.count * 2));
    this.starts = points(floats(this.count * 2));
    const pairBytes = bytes((pairCount ?? 0) * 2);
    const pairs: RegionPair[] = [];
    for (let i = 0; i < pairBytes.length; i += 2) {
      const a = pairBytes[i] ?? 0;
      const b = pairBytes[i + 1] ?? 0;
      pairs.push({ a, b, key: Regions.pairKey(a, b) });
    }
    this.pairs = pairs;
    const ends = floats((segmentCount ?? 0) * 4);
    this.segments = {
      count: segmentCount ?? 0,
      ends,
      pairs: bytes(segmentCount ?? 0),
    };
    this.distance = new Uint16Array(
      buffer,
      offset,
      this.distanceSize * this.distanceSize,
    );
    const adjacency: number[][] = Array.from({ length: this.count }, () => []);
    for (const index of this.segments.pairs) {
      const pair = pairs[index];
      if (!pair) continue;
      const { a, b } = pair;
      if (!adjacency[a]?.includes(b)) adjacency[a]?.push(b);
      if (!adjacency[b]?.includes(a)) adjacency[b]?.push(a);
    }
    this.adjacency = adjacency;
  }

  public static pairKey(a: number, b: number): string {
    return a < b ? `${String(a)}-${String(b)}` : `${String(b)}-${String(a)}`;
  }

  public borderDistance(x: number, z: number): number {
    const { distance, distanceSize: size, distanceStep: step, half } = this;
    const last = size - 1;
    const fx = Math.min(Math.max((x + half) / step, 0), last);
    const fz = Math.min(Math.max((z + half) / step, 0), last);
    const col = Math.min(Math.floor(fx), last - 1);
    const row = Math.min(Math.floor(fz), last - 1);
    const tx = fx - col;
    const tz = fz - row;
    const index = row * size + col;
    const top =
      (distance[index] ?? 0) * (1 - tx) + (distance[index + 1] ?? 0) * tx;
    const bottom =
      (distance[index + size] ?? 0) * (1 - tx) +
      (distance[index + size + 1] ?? 0) * tx;
    return (top * (1 - tz) + bottom * tz) * Regions.CENTIMETRES;
  }
}
