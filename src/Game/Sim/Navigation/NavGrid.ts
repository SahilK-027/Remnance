import { NAVIGATION } from '../../../Config/navigation';
import { WATER } from '../../../Config/water';
import type {
  HeightSampler,
  NavAvoid,
  NavObstacles,
  NavPoint,
} from '../../../Types/navigation';

export default class NavGrid {
  private static readonly HEADER_WORDS = 7;
  private static readonly PROP_REACH = 0.8; // past a prop's edge an animal starts to steer round it
  private static readonly NO_PROPS: readonly NavAvoid[] = [];

  private readonly buffer: ArrayBuffer;
  private readonly costs: Uint8Array;
  private readonly regions: Uint8Array;
  private readonly obstacles: NavObstacles;
  private readonly sampleHeight: HeightSampler;
  private readonly props: Map<number, NavAvoid[]>; // spring pads and chests by each cell near them
  private readonly islands: Map<
    number,
    { labels: Int32Array; sizes: Int32Array }
  >; // per region mask: each cell's patch of 4-connected walkable cells, and each patch's cell count

  public readonly size: number;
  public readonly half: number;
  public regionMask: number;

  public constructor(
    buffer: ArrayBuffer,
    sampleHeight: HeightSampler,
    isSwimmer = false,
    costs: Uint8Array | null = null,
  ) {
    const grid = NavGrid.parse(buffer, isSwimmer);
    this.buffer = buffer;
    this.size = grid.size;
    this.half = grid.half;
    this.regionMask = NAVIGATION.allRegions;
    this.sampleHeight = sampleHeight;
    this.props = new Map();
    this.islands = new Map();
    this.costs = costs ?? grid.costs;
    this.regions = grid.regions;
    this.obstacles = grid.obstacles;
    this.setSwimmer(isSwimmer);
  }

  public block(cells: Uint32Array): void {
    for (const index of cells) this.costs[index] = 0;
    this.islands.clear();
  }

  public blockRound(x: number, z: number, radius: number): void {
    const last = this.size - 1;
    const toCol = Math.min(last, this.cellIndex(x + radius));
    const toRow = Math.min(last, this.cellIndex(z + radius));
    for (let row = Math.max(0, this.cellIndex(z - radius)); row <= toRow; row++)
      for (
        let col = Math.max(0, this.cellIndex(x - radius));
        col <= toCol;
        col++
      )
        if (
          Math.hypot(this.cellCentre(col) - x, this.cellCentre(row) - z) <=
          radius
        )
          this.costs[row * this.size + col] = 0;
    this.islands.clear();
  }

  public copy(): NavGrid {
    const grid = new NavGrid(
      this.buffer,
      this.sampleHeight,
      false,
      this.costs.slice(),
    );
    grid.regionMask = this.regionMask;
    return grid;
  }

  public addProp(x: number, z: number, radius: number): void {
    const prop = { x, z, radius };
    const reach = radius + NavGrid.PROP_REACH;
    const steps = Math.ceil(reach / NAVIGATION.cell);
    const midCol = this.cellIndex(x);
    const midRow = this.cellIndex(z);
    for (let row = midRow - steps; row <= midRow + steps; row++)
      for (let col = midCol - steps; col <= midCol + steps; col++) {
        const index = row * this.size + col;
        const near = this.props.get(index);
        if (near) near.push(prop);
        else this.props.set(index, [prop]);
      }
  }

  public propsNear(x: number, z: number): readonly NavAvoid[] {
    const index = this.cellIndex(z) * this.size + this.cellIndex(x);
    return this.props.get(index) ?? NavGrid.NO_PROPS;
  }

  public isInProp(x: number, z: number): boolean {
    return this.propsNear(x, z).some(
      (prop) => Math.hypot(x - prop.x, z - prop.z) < prop.radius,
    );
  }

  public clearOfProps(x: number, z: number): NavPoint {
    const point = { x, z };
    for (const prop of this.propsNear(x, z)) {
      const away = Math.hypot(x - prop.x, z - prop.z);
      if (away >= prop.radius || away < 1e-3) continue;
      point.x = prop.x + ((x - prop.x) / away) * prop.radius;
      point.z = prop.z + ((z - prop.z) / away) * prop.radius;
    }
    return point;
  }

  public slideRoundProps(
    fromX: number,
    fromZ: number,
    body: { x: number; z: number },
  ): void {
    for (const prop of this.propsNear(body.x, body.z)) {
      if (Math.hypot(body.x - prop.x, body.z - prop.z) >= prop.radius) continue;
      const step = Math.hypot(body.x - fromX, body.z - fromZ);
      const outX = fromX - prop.x;
      const outZ = fromZ - prop.z;
      const from = Math.hypot(outX, outZ);
      const cross = outZ * (body.x - fromX) - outX * (body.z - fromZ);
      const along =
        (Math.sign(cross) || 1) *
        Math.min(step, Math.abs(cross) / prop.radius + step / 2);
      const angle = Math.atan2(outX, outZ) + along / prop.radius;
      const radius = Math.min(prop.radius, from + step);
      body.x = prop.x + Math.sin(angle) * radius;
      body.z = prop.z + Math.cos(angle) * radius;
    }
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
    return (this.regions[row * size + col] ?? 0) & NAVIGATION.regionBits;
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
    const fromCol = this.cellIndex(fromX);
    const fromRow = this.cellIndex(fromZ);
    const toCol = this.cellIndex(toX);
    const toRow = this.cellIndex(toZ);
    if (
      fromCol !== toCol &&
      fromRow !== toRow &&
      (!this.costCell(toCol, fromRow, region) ||
        !this.costCell(fromCol, toRow, region))
    )
      return false;
    const depth = this.overlap(toX, toZ);
    return depth <= 1e-4 || depth < this.overlap(fromX, fromZ) - 1e-4;
  }

  public islandSize(x: number, z: number): number {
    return this.islandCell(this.cellIndex(x), this.cellIndex(z));
  }

  public islandAt(x: number, z: number): number {
    return this.islandLabel(this.cellIndex(x), this.cellIndex(z));
  }

  public nearestWalkable(
    x: number,
    z: number,
    region: number,
    out: NavPoint,
    maxRadius: number = NAVIGATION.path.nearestRadius,
    minIsland = 0,
    island = -1,
  ): boolean {
    const col = this.cellIndex(x);
    const row = this.cellIndex(z);
    const isOpen = (cellCol: number, cellRow: number): boolean =>
      this.costCell(cellCol, cellRow, region) > 0 &&
      (minIsland <= 0 || this.islandCell(cellCol, cellRow) >= minIsland) &&
      (island < 0 || this.islandLabel(cellCol, cellRow) === island);
    if (isOpen(col, row)) {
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
          if (!isOpen(col + offsetX, row + offsetZ)) continue;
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

  private setSwimmer(isSwimmer: boolean): void {
    if (!isSwimmer) return;
    const { steepFrom, steepest, steepCost } = NAVIGATION.swimmer;
    const size = this.size;
    const half = NAVIGATION.cell * 0.5;
    for (let row = 0; row < size; row++) {
      const z = this.cellCentre(row);
      for (let col = 0; col < size; col++) {
        const index = row * size + col;
        const x = this.cellCentre(col);
        if (this.costs[index] || this.overlap(x, z) > 0) continue;
        if (this.sampleHeight(x, z) < WATER.level) {
          this.costs[index] = NAVIGATION.flatCost;
          continue;
        }
        const slope =
          Math.hypot(
            this.sampleHeight(x + half, z) - this.sampleHeight(x - half, z),
            this.sampleHeight(x, z + half) - this.sampleHeight(x, z - half),
          ) / NAVIGATION.cell;
        if (slope > steepFrom && slope <= steepest)
          this.costs[index] = steepCost;
      }
    }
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

  private islandCell(col: number, row: number): number {
    const label = this.islandLabel(col, row);
    if (label < 0) return 0;
    return this.islandsFor(this.regionMask).sizes[label] ?? 0;
  }

  private islandLabel(col: number, row: number): number {
    const size = this.size;
    if (col < 0 || row < 0 || col >= size || row >= size) return -1;
    return this.islandsFor(this.regionMask).labels[row * size + col] ?? -1;
  }

  private islandsFor(mask: number): {
    labels: Int32Array;
    sizes: Int32Array;
  } {
    const cached = this.islands.get(mask);
    if (cached) return cached;
    const size = this.size;
    const cells = size * size;
    const labels = new Int32Array(cells).fill(-1);
    const stack = new Int32Array(cells);
    const counts: number[] = [];
    for (let start = 0; start < cells; start++) {
      if ((labels[start] ?? 0) >= 0 || !(this.costs[start] ?? 0)) continue;
      const region = (this.regions[start] ?? 0) & mask;
      const label = counts.length;
      let count = 0;
      let top = 0;
      stack[top++] = start;
      labels[start] = label;
      while (top > 0) {
        const cell = stack[--top] ?? 0;
        count++;
        const col = cell % size;
        for (let side = 0; side < 4; side++) {
          if ((side === 0 && col === 0) || (side === 1 && col === size - 1))
            continue;
          const next =
            side === 0
              ? cell - 1
              : side === 1
                ? cell + 1
                : side === 2
                  ? cell - size
                  : cell + size;
          if (next < 0 || next >= cells || (labels[next] ?? 0) >= 0) continue;
          if (!(this.costs[next] ?? 0)) continue;
          if (((this.regions[next] ?? 0) & mask) !== region) continue;
          labels[next] = label;
          stack[top++] = next;
        }
      }
      counts.push(count);
    }
    const islands = { labels, sizes: Int32Array.from(counts) };
    this.islands.set(mask, islands);
    return islands;
  }

  private static parse(
    buffer: ArrayBuffer,
    isSwimmer: boolean,
  ): {
    size: number;
    half: number;
    costs: Uint8Array;
    regions: Uint8Array;
    obstacles: NavObstacles;
  } {
    const header = new Uint32Array(buffer, 0, NavGrid.HEADER_WORDS);
    const [version, size, half, count, profileCount, bucketSize, buckets] =
      Array.from(header);
    if (version !== NAVIGATION.version) {
      throw new Error(`Nav grid version ${String(version)}`);
    }
    const cells = (size ?? 0) * (size ?? 0);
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
    return {
      size: size ?? 0,
      half: half ?? 0,
      costs: isSwimmer ? bytes(cells).slice() : bytes(cells),
      regions: bytes(cells),
      obstacles: {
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
      },
    };
  }
}
