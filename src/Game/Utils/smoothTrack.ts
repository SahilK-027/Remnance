import type * as THREE from 'three';

export function smoothTrack(
  times: readonly number[],
  points: readonly THREE.Vector3[],
  time: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  for (const axis of ['x', 'y', 'z'] as const) {
    const values = points.map((point) => point[axis]);
    out[axis] = smoothValue(times, values, time);
  }
  return out;
}

function smoothValue(
  times: readonly number[],
  values: readonly number[],
  time: number,
): number {
  const last = times.length - 1;
  const next = times.findIndex((at) => at > time);
  if (next === 0) return values[0] ?? 0;
  if (next === -1) return values[last] ?? 0;
  const [from = 0, to = 1] = [times[next - 1], times[next]];
  const [start = 0, end = 0] = [values[next - 1], values[next]];
  const span = to - from;
  const share = (time - from) / span;
  const leaving = speedAt(times, values, next - 1) * span;
  const arriving = speedAt(times, values, next) * span;
  const square = share * share;
  const cube = square * share;
  return (
    start * (2 * cube - 3 * square + 1) +
    leaving * (cube - 2 * square + share) +
    end * (3 * square - 2 * cube) +
    arriving * (cube - square)
  );
}

function speedAt(
  times: readonly number[],
  values: readonly number[],
  index: number,
): number {
  const before = slope(times, values, index - 1);
  const after = slope(times, values, index);
  if (before * after <= 0) return 0;
  return (2 * before * after) / (before + after);
}

function slope(
  times: readonly number[],
  values: readonly number[],
  index: number,
): number {
  const [from, to] = [times[index], times[index + 1]];
  const [start, end] = [values[index], values[index + 1]];
  if (from === undefined || to === undefined) return 0;
  if (start === undefined || end === undefined) return 0;
  return (end - start) / (to - from);
}
