import type * as THREE from 'three';
import { ARCHERY } from '../../../../Config/archery';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import type {
  WindRoll,
  WindRound,
  WindSide,
} from '../../../../Types/windTrial';

const SHOT_HEIGHT = 1.5; // m above the mark the bow looses from

export function between(range: readonly [number, number]): number {
  return range[0] + Math.random() * (range[1] - range[0]);
}

export function halfStep(value: number): number {
  return Math.round(value * 2) / 2;
}

function candidate(mark: THREE.Vector3, depths: readonly number[]): WindRoll {
  const { rounds, arrows, driftPerWind, turnChance } = WIND_TRIAL;
  const launch = ARCHERY.params.launchSpeed;
  const list: WindRound[] = [];
  let score = 0;
  let side: WindSide = Math.random() < 0.5 ? -1 : 1;
  rounds.forEach((round, index) => {
    if (index > 0 && Math.random() < turnChance) side = side === 1 ? -1 : 1;
    const speed = halfStep(between(round.wind));
    const x = (Math.random() * 2 - 1) * round.x;
    const y = between(round.y);
    const z = depths[index] ?? 0;
    const distance = Math.hypot(
      x - mark.x,
      y - mark.y - SHOT_HEIGHT,
      z - mark.z,
    );
    const drift = speed * driftPerWind * (distance / launch);
    score += (arrows[index] ?? 0) * (drift / round.radius);
    list.push({ x, y, z, radius: round.radius, side, speed, distance });
  });
  return { rounds: list, score };
}

export function rollWind(
  mark: THREE.Vector3,
  depths: readonly number[],
): WindRoll {
  const [low, high] = WIND_TRIAL.band;
  const middle = (low + high) / 2;
  let best = candidate(mark, depths);
  for (let i = 0; i < WIND_TRIAL.rolls; i++) {
    if (best.score >= low && best.score <= high) return best;
    const next = candidate(mark, depths);
    if (Math.abs(next.score - middle) < Math.abs(best.score - middle))
      best = next;
  }
  return best;
}
