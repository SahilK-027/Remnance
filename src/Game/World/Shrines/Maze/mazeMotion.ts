import * as THREE from 'three';
import { MAZE } from '../../../../Config/maze';

const { sink, rise } = MAZE.motion;

export const SINK_TOTAL = sink.spread + sink.time;
export const RISE_TOTAL = rise.spread + rise.time;

export function sunkBy(clock: number, near: number): number {
  const share = THREE.MathUtils.clamp(
    (clock - (1 - near) * sink.spread) / sink.time,
    0,
    1,
  );
  return share * share * (1.6 - 0.6 * share);
}

export function risenBy(clock: number, near: number): number {
  const share = THREE.MathUtils.clamp(
    (clock - near * rise.spread) / rise.time,
    0,
    1,
  );
  const eased = 1 - (1 - share) ** 2.4;
  return eased * eased * (1.5 - 0.5 * eased);
}
