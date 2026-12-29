import { TERRAIN } from '../../../Config/terrain';
import type { DeerGround, DeerPoint, DeerReach } from '../../../Types/deer';

export default class DeerRoutes {
  private static readonly CELL = 3;
  private static readonly HALF = TERRAIN.width / 2;
  private static readonly COLS = Math.ceil(TERRAIN.width / DeerRoutes.CELL);
  private static readonly UNKNOWN = 0;
  private static readonly SHUT = 1;
  private static readonly OPEN = 2;
  private static readonly SHORTER = 1e-3; // distance a way must save to replace the known one
  private static readonly SEE_STEP = 1; // between the spots tested on a straight line
  private static readonly SIDES = [
    { colStep: 1, rowStep: 0, length: 1 },
    { colStep: -1, rowStep: 0, length: 1 },
    { colStep: 0, rowStep: 1, length: 1 },
    { colStep: 0, rowStep: -1, length: 1 },
    { colStep: 1, rowStep: 1, length: Math.SQRT2 },
    { colStep: 1, rowStep: -1, length: Math.SQRT2 },
    { colStep: -1, rowStep: 1, length: Math.SQRT2 },
    { colStep: -1, rowStep: -1, length: Math.SQRT2 },
  ] as const;

  private readonly isOpen: DeerGround;
  private readonly known: Uint8Array;
  private readonly travelled: Float32Array; // from the start, Infinity where not reached
  private readonly parents: Int32Array;
  private readonly touched: number[];

  public constructor(isOpen: DeerGround) {
    const count = DeerRoutes.COLS * DeerRoutes.COLS;
    this.isOpen = isOpen;
    this.known = new Uint8Array(count);
    this.travelled = new Float32Array(count).fill(Infinity);
    this.parents = new Int32Array(count).fill(-1);
    this.touched = [];
  }

  public find(
    from: DeerPoint,
    region: number,
    { radius, canPass, canEnd, score }: DeerReach,
  ): DeerPoint[] | null {
    this.clear();
    const start = DeerRoutes.cellOf(from);
    this.reach(start, 0, -1);
    const { COLS, CELL, SIDES, SHORTER } = DeerRoutes;
    const farthest = radius * radius;
    for (const cell of this.touched) {
      const sofar = this.travelled[cell] ?? 0;
      for (const { colStep, rowStep, length } of SIDES) {
        const side = cell + rowStep * COLS + colStep;
        const total = sofar + length * CELL;
        if ((this.travelled[side] ?? 0) <= total + SHORTER) continue;
        const x = DeerRoutes.xOf(side);
        const z = DeerRoutes.zOf(side);
        if ((x - from.x) ** 2 + (z - from.z) ** 2 > farthest) continue;
        if (!this.isCellOpen(side, x, z, region)) continue;
        if (!canPass(x, z, total)) continue;
        this.reach(side, total, cell);
      }
    }
    let best = -1;
    let bestScore = -Infinity;
    for (const cell of this.touched) {
      if (cell === start) continue;
      const x = DeerRoutes.xOf(cell);
      const z = DeerRoutes.zOf(cell);
      const value = score(x, z, this.travelled[cell] ?? 0);
      if (value <= bestScore || !canEnd(x, z)) continue;
      best = cell;
      bestScore = value;
    }
    return best < 0 ? null : this.trace(best, from, region);
  }

  public canSee(from: DeerPoint, to: DeerPoint, region: number): boolean {
    const length = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.max(1, Math.ceil(length / DeerRoutes.SEE_STEP));
    for (let step = 1; step <= steps; step++) {
      const share = step / steps;
      const x = from.x + (to.x - from.x) * share;
      const z = from.z + (to.z - from.z) * share;
      if (!this.isOpen(x, z, region)) return false;
    }
    return true;
  }

  private trace(end: number, from: DeerPoint, region: number): DeerPoint[] {
    const cells: DeerPoint[] = [];
    for (let cell = end; cell >= 0; cell = this.parents[cell] ?? -1)
      cells.push(DeerRoutes.centreOf(cell));
    cells.reverse();
    const route: DeerPoint[] = [];
    let last = from;
    for (let i = 1; i < cells.length - 1; i++) {
      const spot = cells[i];
      const next = cells[i + 1];
      if (!spot || !next || this.canSee(last, next, region)) continue;
      route.push(spot);
      last = spot;
    }
    route.push(DeerRoutes.centreOf(end));
    return route;
  }

  private reach(cell: number, length: number, parent: number): void {
    this.travelled[cell] = length;
    this.parents[cell] = parent;
    this.touched.push(cell);
  }

  private clear(): void {
    for (const cell of this.touched) {
      this.travelled[cell] = Infinity;
      this.parents[cell] = -1;
    }
    this.touched.length = 0;
  }

  private isCellOpen(
    cell: number,
    x: number,
    z: number,
    region: number,
  ): boolean {
    let known = this.known[cell];
    if (known === DeerRoutes.UNKNOWN) {
      const isOpen = this.isOpen(x, z, region);
      known = isOpen ? DeerRoutes.OPEN : DeerRoutes.SHUT;
      this.known[cell] = known;
    }
    return known === DeerRoutes.OPEN;
  }

  private static cellOf({ x, z }: DeerPoint): number {
    const { CELL, HALF, COLS } = DeerRoutes;
    return Math.floor((z + HALF) / CELL) * COLS + Math.floor((x + HALF) / CELL);
  }

  private static centreOf(cell: number): DeerPoint {
    return { x: DeerRoutes.xOf(cell), z: DeerRoutes.zOf(cell) };
  }

  private static xOf(cell: number): number {
    const { CELL, HALF, COLS } = DeerRoutes;
    return ((cell % COLS) + 0.5) * CELL - HALF;
  }

  private static zOf(cell: number): number {
    const { CELL, HALF, COLS } = DeerRoutes;
    return (Math.floor(cell / COLS) + 0.5) * CELL - HALF;
  }
}
