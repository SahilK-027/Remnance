import { NAVIGATION } from '../../../Config/navigation';
import type { NavPath, NavPoint } from '../../../Types/navigation';
import type NavGrid from './NavGrid';

export default class PathFinder {
  private static readonly NEIGHBOUR_X = [1, -1, 0, 0, 1, 1, -1, -1];
  private static readonly NEIGHBOUR_Z = [0, 0, 1, -1, 1, -1, 1, -1];

  private readonly grid: NavGrid;
  private readonly travelled: Float32Array; // g score per window cell
  private readonly parents: Int32Array;
  private readonly stamps: Uint32Array; // 2 times search when open, plus one when closed
  private readonly heapNodes: Int32Array;
  private readonly heapScores: Float32Array;
  private readonly route: Int32Array; // window cells from the end back to the start
  private readonly goal: NavPoint;
  private search: number;
  private heapLength: number;
  private windowLeft: number;
  private windowTop: number;
  private windowWidth: number;

  public constructor(grid: NavGrid) {
    const area = NAVIGATION.path.maxWindow * NAVIGATION.path.maxWindow;
    this.grid = grid;
    this.travelled = new Float32Array(area);
    this.parents = new Int32Array(area);
    this.stamps = new Uint32Array(area);
    this.heapNodes = new Int32Array(area);
    this.heapScores = new Float32Array(area);
    this.route = new Int32Array(area);
    this.goal = { x: 0, z: 0 };
    this.search = 0;
    this.heapLength = 0;
    this.windowLeft = 0;
    this.windowTop = 0;
    this.windowWidth = 0;
  }

  public static createPath(): NavPath {
    return {
      points: new Float32Array(NAVIGATION.path.minPoints * 2),
      count: 0,
      reached: false,
    };
  }

  public findPath(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    region: number,
    out: NavPath,
  ): NavPath {
    const { maxWindow, nodeBudget, windowMargin, reachSnap, goalSnap } =
      NAVIGATION.path;
    const grid = this.grid;
    out.count = 0;
    out.reached = false;
    const startCol = grid.cellIndex(fromX);
    const startRow = grid.cellIndex(fromZ);
    const goalFound = grid.nearestWalkable(
      toX,
      toZ,
      region,
      this.goal,
      goalSnap,
    );
    const goalX = goalFound ? this.goal.x : toX;
    const goalZ = goalFound ? this.goal.z : toZ;
    const goalCol = grid.cellIndex(goalX);
    const goalRow = grid.cellIndex(goalZ);

    if (goalFound && grid.lineOfSight(fromX, fromZ, goalX, goalZ, region)) {
      PathFinder.ensure(out, 1);
      out.points[0] = goalX;
      out.points[1] = goalZ;
      out.count = 1;
      out.reached = Math.hypot(goalX - toX, goalZ - toZ) < reachSnap;
      return out;
    }

    let left = Math.min(startCol, goalCol) - windowMargin;
    let top = Math.min(startRow, goalRow) - windowMargin;
    let right = Math.max(startCol, goalCol) + windowMargin;
    let bottom = Math.max(startRow, goalRow) + windowMargin;
    if (right - left + 1 > maxWindow) {
      left = ((startCol + goalCol) >> 1) - (maxWindow >> 1);
      right = left + maxWindow - 1;
    }
    if (bottom - top + 1 > maxWindow) {
      top = ((startRow + goalRow) >> 1) - (maxWindow >> 1);
      bottom = top + maxWindow - 1;
    }
    const size = grid.size;
    left = Math.max(1, left);
    top = Math.max(1, top);
    right = Math.min(size - 2, right);
    bottom = Math.min(size - 2, bottom);
    const width = right - left + 1;
    this.windowLeft = left;
    this.windowTop = top;
    this.windowWidth = width;
    const inWindow = (col: number, row: number): boolean =>
      col >= left && row >= top && col <= right && row <= bottom;
    if (!inWindow(startCol, startRow)) return out;
    const goalInWindow = inWindow(goalCol, goalRow);

    const heuristic = (col: number, row: number): number => {
      const acrossX = Math.abs(col - goalCol);
      const acrossZ = Math.abs(row - goalRow);
      return (
        (acrossX + acrossZ + (Math.SQRT2 - 2) * Math.min(acrossX, acrossZ)) *
        NAVIGATION.path.heuristicWeight
      );
    };

    this.search++;
    const open = this.search * 2;
    const closed = open + 1;
    const { travelled, parents, stamps } = this;
    this.heapLength = 0;
    const start = (startRow - top) * width + (startCol - left);
    travelled[start] = 0;
    parents[start] = -1;
    stamps[start] = open;
    this.push(start, heuristic(startCol, startRow));
    let best = start;
    let bestHeuristic = heuristic(startCol, startRow);
    let found = -1;
    let budget = nodeBudget;

    while (this.heapLength > 0 && budget-- > 0) {
      const current = this.pop();
      if (stamps[current] === closed) continue;
      stamps[current] = closed;
      const col = (current % width) + left;
      const row = Math.floor(current / width) + top;
      if (goalInWindow && col === goalCol && row === goalRow) {
        found = current;
        break;
      }
      const remaining = heuristic(col, row);
      if (remaining < bestHeuristic) {
        bestHeuristic = remaining;
        best = current;
      }
      const sofar = travelled[current] ?? 0;
      for (let k = 0; k < 8; k++) {
        const nextCol = col + (PathFinder.NEIGHBOUR_X[k] ?? 0);
        const nextRow = row + (PathFinder.NEIGHBOUR_Z[k] ?? 0);
        if (!inWindow(nextCol, nextRow)) continue;
        const cost = grid.costCell(nextCol, nextRow, region);
        if (!cost) continue;
        if (
          k >= 4 &&
          (!grid.costCell(nextCol, row, region) ||
            !grid.costCell(col, nextRow, region))
        ) {
          continue;
        }
        const next = (nextRow - top) * width + (nextCol - left);
        if (stamps[next] === closed) continue;
        const score =
          sofar + (k >= 4 ? Math.SQRT2 : 1) * (cost / NAVIGATION.flatCost);
        if (stamps[next] === open && score >= (travelled[next] ?? 0)) continue;
        travelled[next] = score;
        parents[next] = current;
        stamps[next] = open;
        this.push(next, score + heuristic(nextCol, nextRow));
      }
    }

    const end = found >= 0 ? found : best;
    out.reached =
      found >= 0 && Math.hypot(goalX - toX, goalZ - toZ) < reachSnap;
    let length = 0;
    for (
      let cell = end;
      cell !== -1 && length < this.route.length;
      cell = parents[cell] ?? -1
    ) {
      this.route[length++] = cell;
    }
    this.stringPull(
      out,
      length,
      fromX,
      fromZ,
      region,
      found >= 0,
      goalX,
      goalZ,
    );
    return out;
  }

  private stringPull(
    out: NavPath,
    length: number,
    fromX: number,
    fromZ: number,
    region: number,
    found: boolean,
    goalX: number,
    goalZ: number,
  ): void {
    PathFinder.ensure(out, length);
    let anchorX = fromX;
    let anchorZ = fromZ;
    const sees = (index: number): boolean =>
      this.grid.lineOfSight(
        anchorX,
        anchorZ,
        this.routeX(index),
        this.routeZ(index),
        region,
      );
    let next = length - 2;
    while (next >= 0) {
      let visible = next;
      let step = 1;
      let hidden = -1;
      while (visible - step >= 0) {
        if (sees(visible - step)) {
          visible -= step;
          step *= 2;
        } else {
          hidden = visible - step;
          break;
        }
      }
      if (hidden < 0 && visible > 0) {
        if (sees(0)) visible = 0;
        else hidden = 0;
      }
      if (hidden >= 0) {
        let low = hidden;
        let high = visible;
        while (high - low > 1) {
          const middle = (low + high) >> 1;
          if (sees(middle)) high = middle;
          else low = middle;
        }
        visible = high;
      }
      const pointX = visible === 0 && found ? goalX : this.routeX(visible);
      const pointZ = visible === 0 && found ? goalZ : this.routeZ(visible);
      out.points[out.count * 2] = pointX;
      out.points[out.count * 2 + 1] = pointZ;
      out.count++;
      anchorX = pointX;
      anchorZ = pointZ;
      next = visible - 1;
    }
  }

  private routeX(index: number): number {
    const cell = this.route[index] ?? 0;
    return this.grid.cellCentre((cell % this.windowWidth) + this.windowLeft);
  }

  private routeZ(index: number): number {
    const cell = this.route[index] ?? 0;
    return this.grid.cellCentre(
      Math.floor(cell / this.windowWidth) + this.windowTop,
    );
  }

  private push(node: number, score: number): void {
    const nodes = this.heapNodes;
    const scores = this.heapScores;
    let index = this.heapLength++;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if ((scores[parent] ?? 0) <= score) break;
      nodes[index] = nodes[parent] ?? 0;
      scores[index] = scores[parent] ?? 0;
      index = parent;
    }
    nodes[index] = node;
    scores[index] = score;
  }

  private pop(): number {
    const nodes = this.heapNodes;
    const scores = this.heapScores;
    const top = nodes[0] ?? 0;
    const length = --this.heapLength;
    if (length > 0) {
      const node = nodes[length] ?? 0;
      const score = scores[length] ?? 0;
      let index = 0;
      for (;;) {
        let child = 2 * index + 1;
        if (child >= length) break;
        if (
          child + 1 < length &&
          (scores[child + 1] ?? 0) < (scores[child] ?? 0)
        ) {
          child++;
        }
        if ((scores[child] ?? 0) >= score) break;
        nodes[index] = nodes[child] ?? 0;
        scores[index] = scores[child] ?? 0;
        index = child;
      }
      nodes[index] = node;
      scores[index] = score;
    }
    return top;
  }

  private static ensure(out: NavPath, count: number): void {
    if (out.points.length < count * 2) {
      out.points = new Float32Array(
        Math.max(NAVIGATION.path.minPoints, count) * 2,
      );
    }
  }
}
