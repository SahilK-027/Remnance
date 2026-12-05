import { REMEMBERED_PATH } from '../../../../Config/rememberedPath';
import type { PathCell } from '../../../../Types/rememberedPath';

interface PathStats {
  readonly length: number;
  readonly turns: number;
  readonly maxRun: number;
}

interface PathOption extends PathCell {
  readonly weight: number;
  readonly isLateral: boolean;
}

export function generatePath(
  rows: number,
  cols: number,
  random: () => number,
): PathCell[] {
  const { rolls, turns, maxRun } = REMEMBERED_PATH.path;
  const middle = (turns[0] + turns[1]) / 2;
  let best: PathCell[] = [];
  let bestDistance = Infinity;
  for (let i = 0; i < rolls; i++) {
    const path = walk(rows, cols, random);
    const stats = pathStats(path);
    if (isInBand(stats)) return path;
    const distance =
      Math.abs(stats.turns - middle) + Math.max(0, stats.maxRun - maxRun) * 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = path;
    }
  }
  return best;
}

export function pathStats(path: readonly PathCell[]): PathStats {
  let turns = 0;
  let run = 1;
  let maxRun = 1;
  for (let i = 2; i < path.length; i++) {
    const before = path[i - 2];
    const middle = path[i - 1];
    const after = path[i];
    if (!before || !middle || !after) continue;
    const firstCol = middle.col - before.col;
    const firstRow = middle.row - before.row;
    const nextCol = after.col - middle.col;
    const nextRow = after.row - middle.row;
    if (firstCol !== nextCol || firstRow !== nextRow) turns++;
    if (nextRow === 1) {
      run = firstRow === 1 ? run + 1 : 1;
      maxRun = Math.max(maxRun, run);
    }
  }
  return { length: path.length, turns, maxRun };
}

function isInBand({ turns, maxRun, length }: PathStats): boolean {
  const band = REMEMBERED_PATH.path;
  return (
    turns >= band.turns[0] &&
    turns <= band.turns[1] &&
    maxRun <= band.maxRun &&
    length >= band.length[0] &&
    length <= band.length[1]
  );
}

function walk(rows: number, cols: number, random: () => number): PathCell[] {
  const { maxLateralRun, forwardWeight, lateralWeight } = REMEMBERED_PATH.path;
  let col = Math.floor(random() * cols);
  let row = 0;
  const path: PathCell[] = [{ col, row }];
  const seen = new Set([row * cols + col]);
  let lateralRun = 0;
  while (row < rows - 1) {
    const options: PathOption[] = [
      { col, row: row + 1, weight: forwardWeight, isLateral: false },
    ];
    if (lateralRun < maxLateralRun) {
      for (const side of [-1, 1]) {
        const next = col + side;
        if (next >= 0 && next < cols && !seen.has(row * cols + next))
          options.push({
            col: next,
            row,
            weight: lateralWeight,
            isLateral: true,
          });
      }
    }
    const pick = choose(options, random);
    col = pick.col;
    row = pick.row;
    lateralRun = pick.isLateral ? lateralRun + 1 : 0;
    seen.add(row * cols + col);
    path.push({ col, row });
  }
  return path;
}

function choose(
  options: readonly PathOption[],
  random: () => number,
): PathOption {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  let roll = random() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll < 0) return option;
  }
  const last = options[options.length - 1];
  if (!last) throw new Error('A path step needs at least one option');
  return last;
}
