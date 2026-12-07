import type { MazeCell, MazeLamp, MazeLayout } from '../../../../Types/maze';
import { pickRandom, shuffle } from '../../../Utils/random';

interface MazeOptions {
  readonly cells: number;
  readonly outerLoops: number;
  readonly deadEndPools: number;
  readonly lamps: number;
  readonly route: readonly [number, number]; // cells the easiest gate's way to the heart must take
  readonly choices: number; // junctions that way must pass at least
  readonly rolls: number; // layouts tried before the closest one is kept
  readonly deadEnd: number; // cells a dead-end branch runs at least before it stops, so none is seen from its junction
}

interface MazeRoll {
  readonly layout: MazeLayout;
  readonly miss: number; // cells and choices short of or past the target, 0 inside it
}

interface Grid {
  readonly cells: number;
  readonly middle: number;
  readonly east: boolean[];
  readonly north: boolean[];
}

const STEPS: readonly (readonly [number, number])[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const LOOP_TURNS: readonly (readonly [number, number])[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const RING_SIDE = 4; // cells along each side of the middle ring walk
const RING_LENGTH = RING_SIDE * 4;
const DEAD_END_PASSES = 4; // a join can leave a new short stub behind it, so the check repeats

export function generateMaze(
  options: MazeOptions,
  random: () => number = Math.random,
): MazeLayout {
  let best: MazeRoll | null = null;
  for (let i = 0; i < options.rolls; i++) {
    const roll = rollMaze(options, random);
    if (roll.miss === 0) return roll.layout;
    if (!best || roll.miss < best.miss) best = roll;
  }
  if (!best) throw new Error('The maze needs at least one roll');
  return best.layout;
}

function rollMaze(options: MazeOptions, random: () => number): MazeRoll {
  const { cells } = options;
  const grid: Grid = {
    cells,
    middle: Math.floor(cells / 2),
    east: new Array<boolean>(cells * cells).fill(true),
    north: new Array<boolean>(cells * cells).fill(true),
  };
  openHeart(grid);
  const outer = allCells(cells).filter((cell) => ring(grid, cell) >= 3);
  carveOuter(grid, outer, options.outerLoops, random);
  lengthenDeadEnds(grid, outer, options.deadEnd, random);
  const decoyEnd = carveMiddleRing(grid, random);
  const gates = new Set(gateCells(grid).map((cell) => indexOf(grid, cell)));
  const deadEnds = shuffle(
    outer.filter(
      (cell) => openings(grid, cell) === 1 && !gates.has(indexOf(grid, cell)),
    ),
    random,
  );
  const pools = [...deadEnds.slice(0, options.deadEndPools), decoyEnd];
  const { length, choices } = easiestWay(grid, gates);
  const [shortest, longest] = options.route;
  return {
    layout: {
      cells,
      east: grid.east,
      north: grid.north,
      pools,
      lamps: placeLamps(grid, options.lamps, pools, gates, random),
    },
    miss:
      Math.max(0, shortest - length, length - longest) +
      Math.max(0, options.choices - choices) +
      outer.filter(
        (cell) =>
          !gates.has(indexOf(grid, cell)) &&
          openings(grid, cell) === 1 &&
          branchLength(grid, cell, gates) < options.deadEnd,
      ).length,
  };
}

function openHeart(grid: Grid): void {
  const { middle } = grid;
  for (let column = middle - 1; column <= middle + 1; column++) {
    for (let row = middle - 1; row <= middle + 1; row++) {
      const cell = { column, row };
      for (const next of neighbours(grid, cell))
        if (ring(grid, next) <= 1) open(grid, cell, next);
    }
  }
}

function carveOuter(
  grid: Grid,
  outer: readonly MazeCell[],
  loops: number,
  random: () => number,
): void {
  const first = outer[0];
  if (!first) return;
  const seen = new Set([indexOf(grid, first)]);
  const stack: MazeCell[] = [first];
  let cell = stack.at(-1);
  while (cell) {
    const unseen = neighbours(grid, cell).filter(
      (next) => ring(grid, next) >= 3 && !seen.has(indexOf(grid, next)),
    );
    if (unseen.length === 0) {
      stack.pop();
      cell = stack.at(-1);
      continue;
    }
    const next = pickRandom(unseen, random);
    open(grid, cell, next);
    seen.add(indexOf(grid, next));
    stack.push(next);
    cell = next;
  }
  for (let i = 0; i < loops; i++) {
    const from = pickRandom(outer, random);
    const next = pickRandom(
      neighbours(grid, from).filter((candidate) => ring(grid, candidate) >= 3),
      random,
    );
    open(grid, from, next);
  }
}

function carveMiddleRing(grid: Grid, random: () => number): MazeCell {
  const { middle } = grid;
  const loop: MazeCell[] = [];
  let column = middle - 2;
  let row = middle - 2;
  for (const [stepColumn, stepRow] of LOOP_TURNS) {
    for (let i = 0; i < RING_SIDE; i++) {
      loop.push({ column, row });
      column += stepColumn;
      row += stepRow;
    }
  }
  const at = (index: number): MazeCell => {
    const cell = loop[index % RING_LENGTH];
    if (!cell) throw new Error('The middle ring walk is incomplete');
    return cell;
  };
  const isSide = (index: number): boolean => {
    const cell = at(index);
    return Math.abs(cell.column - middle) !== Math.abs(cell.row - middle);
  };
  const sides = indices(RING_LENGTH).filter(isSide);
  const heart = pickRandom(
    sides.filter((index) => {
      const cell = at(index);
      return cell.row - middle === 2 || cell.column - middle === 2;
    }),
    random,
  );
  let entry = (heart + RING_LENGTH / 2) % RING_LENGTH;
  if (!isSide(entry)) entry = (entry + 1) % RING_LENGTH;
  for (let i = 0; i < RING_LENGTH; i++) {
    if (i === heart || (i + 1) % RING_LENGTH === entry) continue;
    open(grid, at(i), at(i + 1));
  }
  open(grid, at(heart), inward(grid, at(heart)));
  open(grid, at(entry), outward(grid, at(entry)));
  const arcLength =
    (((entry - heart - 1) % RING_LENGTH) + RING_LENGTH) % RING_LENGTH;
  const arc = indices(arcLength).map((i) => (heart + 1 + i) % RING_LENGTH);
  const start = (heart + 1) % RING_LENGTH;
  const end = (entry - 1 + RING_LENGTH) % RING_LENGTH;
  const decoy = arc.slice(Math.floor(arc.length / 2)).find(isSide) ?? start;
  open(grid, at(decoy), outward(grid, at(decoy)));
  return at(start !== decoy ? start : end);
}

function lengthenDeadEnds(
  grid: Grid,
  outer: readonly MazeCell[],
  shortest: number,
  random: () => number,
): void {
  const gates = new Set(gateCells(grid).map((cell) => indexOf(grid, cell)));
  for (let pass = 0; pass < DEAD_END_PASSES; pass++) {
    let joined = 0;
    for (const cell of shuffle([...outer], random)) {
      if (gates.has(indexOf(grid, cell)) || openings(grid, cell) !== 1)
        continue;
      if (branchLength(grid, cell, gates) >= shortest) continue;
      const closed = neighbours(grid, cell).filter(
        (next) => ring(grid, next) >= 3 && !isOpen(grid, cell, next),
      );
      if (closed.length === 0) continue;
      open(grid, cell, pickRandom(closed, random));
      joined++;
    }
    if (joined === 0) return;
  }
}

function branchLength(
  grid: Grid,
  end: MazeCell,
  gates: ReadonlySet<number>,
): number {
  let previous: MazeCell | null = null;
  let cell = end;
  let length = 1;
  for (;;) {
    const ahead = neighbours(grid, cell).filter(
      (next) =>
        isOpen(grid, cell, next) &&
        !(previous && indexOf(grid, next) === indexOf(grid, previous)),
    );
    const next = ahead[0];
    if (
      ahead.length !== 1 ||
      !next ||
      ring(grid, next) < 3 ||
      gates.has(indexOf(grid, cell))
    )
      return length;
    previous = cell;
    cell = next;
    length++;
  }
}

function easiestWay(
  grid: Grid,
  gates: ReadonlySet<number>,
): { length: number; choices: number } {
  const total = grid.cells * grid.cells;
  const distance = new Int16Array(total).fill(-1);
  const parent = new Int16Array(total).fill(-1);
  const heart = indexOf(grid, { column: grid.middle, row: grid.middle });
  const queue = [heart];
  distance[heart] = 0;
  for (const index of queue) {
    const cell = cellOf(grid, index);
    for (const next of neighbours(grid, cell)) {
      const nextIndex = indexOf(grid, next);
      if (!isOpen(grid, cell, next) || (distance[nextIndex] ?? 0) >= 0)
        continue;
      distance[nextIndex] = (distance[index] ?? 0) + 1;
      parent[nextIndex] = index;
      queue.push(nextIndex);
    }
  }
  let length = Number.POSITIVE_INFINITY;
  let choices = 0;
  for (const gate of gates) {
    const reach = distance[gate] ?? -1;
    if (reach < 0 || reach >= length) continue;
    length = reach;
    choices = 0;
    for (let index = gate; index >= 0; index = parent[index] ?? -1) {
      const cell = cellOf(grid, index);
      if (ring(grid, cell) > 1 && openings(grid, cell) >= 3) choices++;
    }
  }
  return { length, choices };
}

function isOpen(grid: Grid, from: MazeCell, to: MazeCell): boolean {
  if (from.column !== to.column)
    return !(
      grid.east[Math.min(from.column, to.column) * grid.cells + from.row] ??
      true
    );
  return !(
    grid.north[from.column * grid.cells + Math.min(from.row, to.row)] ?? true
  );
}

function cellOf(grid: Grid, index: number): MazeCell {
  return { column: Math.floor(index / grid.cells), row: index % grid.cells };
}

function placeLamps(
  grid: Grid,
  count: number,
  pools: readonly MazeCell[],
  gates: ReadonlySet<number>,
  random: () => number,
): MazeLamp[] {
  const taken = new Set(pools.map((cell) => indexOf(grid, cell)));
  const candidates = shuffle(
    allCells(grid.cells).filter(
      (cell) => ring(grid, cell) >= 2 && !taken.has(indexOf(grid, cell)),
    ),
    random,
  );
  const lamps: MazeLamp[] = [];
  for (const cell of candidates) {
    if (lamps.length >= count) break;
    const side = shuffle([...STEPS], random).find(([column, row]) =>
      isClosed(grid, cell, column, row, gates),
    );
    if (side) lamps.push({ cell, column: side[0], row: side[1] });
  }
  return lamps;
}

function isClosed(
  grid: Grid,
  cell: MazeCell,
  stepColumn: number,
  stepRow: number,
  gates: ReadonlySet<number>,
): boolean {
  const { cells } = grid;
  const column = cell.column + stepColumn;
  const row = cell.row + stepRow;
  if (column < 0 || row < 0 || column >= cells || row >= cells)
    return !gates.has(indexOf(grid, cell));
  if (stepColumn !== 0)
    return grid.east[Math.min(cell.column, column) * cells + cell.row] ?? true;
  return grid.north[cell.column * cells + Math.min(cell.row, row)] ?? true;
}

function inward(grid: Grid, cell: MazeCell): MazeCell {
  const { middle } = grid;
  const toward = (value: number): number =>
    value - Number(value > middle) + Number(value < middle);
  const columnOffset = Math.abs(cell.column - middle);
  if (columnOffset === Math.abs(cell.row - middle))
    return { column: toward(cell.column), row: toward(cell.row) };
  return columnOffset === 2
    ? { column: toward(cell.column), row: cell.row }
    : { column: cell.column, row: toward(cell.row) };
}

function outward(grid: Grid, cell: MazeCell): MazeCell {
  const { middle } = grid;
  const away = (value: number): number =>
    value + Number(value > middle) - Number(value < middle);
  return Math.abs(cell.column - middle) === 2
    ? { column: away(cell.column), row: cell.row }
    : { column: cell.column, row: away(cell.row) };
}

function gateCells(grid: Grid): MazeCell[] {
  const { middle, cells } = grid;
  return [
    { column: middle, row: 0 },
    { column: middle, row: cells - 1 },
    { column: 0, row: middle },
    { column: cells - 1, row: middle },
  ];
}

function openings(grid: Grid, { column, row }: MazeCell): number {
  const { cells, east, north } = grid;
  const index = column * cells + row;
  return (
    Number(column < cells - 1 && !east[index]) +
    Number(column > 0 && !east[index - cells]) +
    Number(row < cells - 1 && !north[index]) +
    Number(row > 0 && !north[index - 1])
  );
}

function open(grid: Grid, from: MazeCell, to: MazeCell): void {
  if (from.column !== to.column) {
    grid.east[Math.min(from.column, to.column) * grid.cells + from.row] = false;
    return;
  }
  grid.north[from.column * grid.cells + Math.min(from.row, to.row)] = false;
}

function neighbours(grid: Grid, { column, row }: MazeCell): MazeCell[] {
  const { cells } = grid;
  return STEPS.map(([stepColumn, stepRow]) => ({
    column: column + stepColumn,
    row: row + stepRow,
  })).filter(
    (next) =>
      next.column >= 0 &&
      next.column < cells &&
      next.row >= 0 &&
      next.row < cells,
  );
}

function ring(grid: Grid, { column, row }: MazeCell): number {
  return Math.max(Math.abs(column - grid.middle), Math.abs(row - grid.middle));
}

function indexOf(grid: Grid, { column, row }: MazeCell): number {
  return column * grid.cells + row;
}

function indices(count: number): number[] {
  const list: number[] = [];
  for (let i = 0; i < count; i++) list.push(i);
  return list;
}

function allCells(cells: number): MazeCell[] {
  const list: MazeCell[] = [];
  for (let column = 0; column < cells; column++)
    for (let row = 0; row < cells; row++) list.push({ column, row });
  return list;
}
