import { NAVIGATION } from '../../../Config/navigation';
import type {
  HeightSampler,
  NavObstacles,
  NavPoint,
} from '../../../Types/navigation';

export default class NavGrid {
  private static readonly HEADER_WORDS = 7;

  private readonly costs: Uint8Array; // 0 blocked
  private readonly regions: Uint8Array; // region id, plus the beach bit
  private readonly obstacles: NavObstacles;
  private readonly sampleHeight: HeightSampler;

  public readonly size: number; // cells per side
  public readonly half: number; // m, the grid covers minus half to half
  public regionMask: number;

  public constructor(buffer: ArrayBuffer, sampleHeight: HeightSampler) {
    const header = new Uint32Array(buffer, 0, NavGrid.HEADER_WORDS);
    const [version, size, half, count, profileCount, bucketSize, buckets] =
      Array.from(header);
    if (version !== NAVIGATION.version) {
      throw new Error(`Nav grid version ${String(version)}`);
    }
    this.size = size ?? 0;
    this.half = half ?? 0;
    this.regionMask = NAVIGATION.allRegions;
    this.sampleHeight = sampleHeight;

    const cells = this.size * this.size;
    const obstacleCount = count ?? 0;
    const bucketCount = (buckets ?? 0) * (buckets ?? 0) + 1;
    let offset = NavGrid.HEADER_WORDS * 4;
    const bytes = (length: number): Uint8Array => {
      const view = new Uint8Array(buffer, offset, length);
      offset += length;
      return view;
    };
    const floats = (length: number): Float32Array => {
      const view = new Float32Array(buffer, offset, length);
      offset += length * 4;
      return view;
    };
    const ints = (length: number): Int32Array => {
      const view = new Int32Array(buffer, offset, length);
      offset += length * 4;
      return view;
    };
    this.costs = bytes(cells);
    this.regions = bytes(cells);
    this.obstacles = {
      x: floats(obstacleCount),
      z: floats(obstacleCount),
      scale: floats(obstacleCount),
      cos: floats(obstacleCount),
      sin: floats(obstacleCount),
      bound: floats(obstacleCount),
      profileOffset: ints(obstacleCount),
      profiles: floats(profileCount ?? 0),
      bucketStart: ints(bucketCount),
      items: ints(obstacleCount),
      bucketSize: bucketSize ?? 1,
      bucketsPerSide: buckets ?? 0,
    };
  }

  public cellIndex(position: number): number {
    return Math.floor((position + this.half) / NAVIGATION.cell);
  }

  public cellCentre(index: number): number {
    return -this.half + (index + 0.5) * NAVIGATION.cell;
  }

  public costCell(col: number, row: number, region: number): number {
    const size = this.size;
    if (col < 0 || row < 0 || col >= size || row >= size) return 0;
    const index = row * size + col;
    return ((this.regions[index] ?? 0) & this.regionMask) === region
      ? (this.costs[index] ?? 0)
      : 0;
  }

  public cost(x: number, z: number, region: number): number {
    return this.costCell(this.cellIndex(x), this.cellIndex(z), region);
  }

  public regionAt(x: number, z: number): number {
    const col = this.cellIndex(x);
    const row = this.cellIndex(z);
    const size = this.size;
    if (col < 0 || row < 0 || col >= size || row >= size) return -1;
    return (this.regions[row * size + col] ?? 0) & NAVIGATION.beachAllowed;
  }

  public walkable(x: number, z: number, region: number): boolean {
    return this.cost(x, z, region) > 0;
  }

  public overlap(x: number, z: number): number {
    const obstacles = this.obstacles;
    const { bucketSize, bucketsPerSide, bucketStart, items } = obstacles;
    const bucketX = Math.floor((x + this.half) / bucketSize);
    const bucketZ = Math.floor((z + this.half) / bucketSize);
    let deepest = 0;
    for (let row = bucketZ - 1; row <= bucketZ + 1; row++) {
      if (row < 0 || row >= bucketsPerSide) continue;
      for (let col = bucketX - 1; col <= bucketX + 1; col++) {
        if (col < 0 || col >= bucketsPerSide) continue;
        const bucket = row * bucketsPerSide + col;
        const end = bucketStart[bucket + 1] ?? 0;
        for (let entry = bucketStart[bucket] ?? 0; entry < end; entry++) {
          const depth = this.obstacleDepth(items[entry] ?? 0, x, z);
          if (depth > deepest) deepest = depth;
        }
      }
    }
    return deepest;
  }

  public canStep(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    region: number,
  ): boolean {
    if (!this.walkable(toX, toZ, region)) return false;
    const depth = this.overlap(toX, toZ);
    return depth <= 1e-4 || depth < this.overlap(fromX, fromZ) - 1e-4;
  }

  public nearestWalkable(
    x: number,
    z: number,
    region: number,
    out: NavPoint,
    maxRadius: number = NAVIGATION.path.nearestRadius,
  ): boolean {
    const col = this.cellIndex(x);
    const row = this.cellIndex(z);
    if (this.costCell(col, row, region)) {
      out.x = x;
      out.z = z;
      return true;
    }
    const rings = Math.ceil(maxRadius / NAVIGATION.cell);
    for (let ring = 1; ring <= rings; ring++) {
      let bestX = 0;
      let bestZ = 0;
      let bestDistance = Infinity;
      for (let offsetZ = -ring; offsetZ <= ring; offsetZ++) {
        for (let offsetX = -ring; offsetX <= ring; offsetX++) {
          if (Math.max(Math.abs(offsetX), Math.abs(offsetZ)) !== ring) continue;
          if (!this.costCell(col + offsetX, row + offsetZ, region)) continue;
          const distance = offsetX * offsetX + offsetZ * offsetZ;
          if (distance < bestDistance) {
            bestDistance = distance;
            bestX = offsetX;
            bestZ = offsetZ;
          }
        }
      }
      if (bestDistance < Infinity) {
        out.x = this.cellCentre(col + bestX);
        out.z = this.cellCentre(row + bestZ);
        return true;
      }
    }
    return false;
  }

  public lineOfSight(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    region: number,
    maxCost = 0,
  ): boolean {
    const deltaX = toX - fromX;
    const deltaZ = toZ - fromZ;
    const length = Math.hypot(deltaX, deltaZ);
    const steps = Math.max(1, Math.ceil(length / (NAVIGATION.cell * 0.5)));
    let previousCol = -1;
    let previousRow = -1;
    for (let step = 0; step <= steps; step++) {
      const along = step / steps;
      const col = this.cellIndex(fromX + deltaX * along);
      const row = this.cellIndex(fromZ + deltaZ * along);
      if (col === previousCol && row === previousRow) continue;
      if (previousCol >= 0 && col !== previousCol && row !== previousRow) {
        if (
          !this.costCell(col, previousRow, region) ||
          !this.costCell(previousCol, row, region)
        ) {
          return false;
        }
      }
      previousCol = col;
      previousRow = row;
      const cost = this.costCell(col, row, region);
      if (!cost || (maxCost && cost > maxCost)) return false;
    }
    return true;
  }

  public grade(
    x: number,
    z: number,
    yaw: number,
    step: number = NAVIGATION.gradeStep,
  ): number {
    const stepX = Math.sin(yaw) * step;
    const stepZ = Math.cos(yaw) * step;
    return (
      (this.sampleHeight(x + stepX, z + stepZ) -
        this.sampleHeight(x - stepX, z - stepZ)) /
      (2 * step)
    );
  }

  private obstacleDepth(index: number, x: number, z: number): number {
    const obstacles = this.obstacles;
    const offsetX = x - (obstacles.x[index] ?? 0);
    const offsetZ = z - (obstacles.z[index] ?? 0);
    const bound = obstacles.bound[index] ?? 0;
    const distanceSquared = offsetX * offsetX + offsetZ * offsetZ;
    if (distanceSquared >= bound * bound) return 0;
    const radius = this.profileRadius(
      obstacles.profileOffset[index] ?? 0,
      offsetX,
      offsetZ,
      obstacles.cos[index] ?? 1,
      obstacles.sin[index] ?? 0,
    );
    return (
      radius * (obstacles.scale[index] ?? 1) +
      NAVIGATION.agentRadius -
      Math.sqrt(distanceSquared)
    );
  }

  private profileRadius(
    offset: number,
    offsetX: number,
    offsetZ: number,
    cos: number,
    sin: number,
  ): number {
    const sectors = NAVIGATION.directions;
    const localX = cos * offsetX - sin * offsetZ;
    const localZ = sin * offsetX + cos * offsetZ;
    let sector = (Math.atan2(localZ, localX) / (Math.PI * 2)) * sectors - 0.5;
    if (sector < 0) sector += sectors;
    const first = Math.floor(sector);
    const blend = sector - first;
    const profiles = this.obstacles.profiles;
    const near = profiles[offset + (first % sectors)] ?? 0;
    const far = profiles[offset + ((first + 1) % sectors)] ?? 0;
    return near + (far - near) * blend;
  }
}
