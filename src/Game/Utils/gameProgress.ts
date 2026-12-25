import { COMPLETION, LEVELS } from '../../Config/journey';
import type { CompletionCounts, GameProgress } from '../../Types/journey';

function levelXp(level: number, maxXp: number): number {
  const share = (level - 1) / (LEVELS.count - 1);
  return Math.round(maxXp * share ** LEVELS.curve);
}

export function gameProgress(counts: CompletionCounts): GameProgress {
  let xp = 0;
  let maxXp = 0;
  for (const part of COMPLETION) {
    const { done, total } = counts[part.id];
    xp += Math.min(done, total) * part.xp;
    maxXp += total * part.xp;
  }
  let level = 1;
  while (level < LEVELS.count && xp >= levelXp(level + 1, maxXp)) level += 1;
  return {
    percent: maxXp > 0 ? Math.floor((xp / maxXp) * 100) : 0,
    xp,
    maxXp,
    level,
    nextXp: level < LEVELS.count ? levelXp(level + 1, maxXp) : null,
  };
}

export function xpText(xp: number): string {
  return xp.toLocaleString('en-US');
}
