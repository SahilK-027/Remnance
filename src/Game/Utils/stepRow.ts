export function stepRow(
  index: number,
  step: 1 | -1,
  columns: number,
  groups: readonly number[], // tiles per group, each group starts a new row
): number {
  let start = 0;
  let before = 0;
  let group = 0;
  while (group < groups.length - 1 && index >= start + (groups[group] ?? 0)) {
    before = start;
    start += groups[group] ?? 0;
    group++;
  }
  const size = groups[group] ?? 0;
  const place = index - start;
  const column = place % columns;
  const next = place + step * columns;
  if (next >= 0 && next < size) return start + next;
  if (step > 0) {
    const isLastRow = place - column + columns >= size;
    const after = groups[group + 1];
    if (isLastRow && after) return start + size + Math.min(column, after - 1);
    return start + size - 1;
  }
  if (group === 0) return 0;
  const lastRow = Math.floor((start - before - 1) / columns) * columns;
  return Math.min(before + lastRow + column, start - 1);
}
