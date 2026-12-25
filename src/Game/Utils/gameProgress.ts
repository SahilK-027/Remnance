import { BADGES, COMPLETION, LEVELS } from '../../Config/journey';
import type {
  BadgeTier,
  CompletionCounts,
  CompletionId,
  CompletionShare,
} from '../../Types/journey';

function maxXp(counts: CompletionCounts): number {
  return COMPLETION.reduce((sum, { id, xp }) => sum + counts[id].total * xp, 0);
}

export function gameLevel(counts: CompletionCounts): number {
  const xp = COMPLETION.reduce(
    (sum, part) =>
      sum + Math.min(counts[part.id].done, counts[part.id].total) * part.xp,
    0,
  );
  return Math.floor((xp * 100) / Math.max(1, maxXp(counts)));
}

export function doneShare(counts: CompletionCounts, id: CompletionId): number {
  const { done, total } = counts[id];
  return total > 0 ? Math.min(1, done / total) : 0;
}

export function doneText(counts: CompletionCounts, id: CompletionId): string {
  const { done, total } = counts[id];
  return id === 'explored'
    ? `${String(Math.floor((done * 100) / Math.max(1, total)))}%`
    : `${String(done)} / ${String(total)}`;
}

export function completionShare(
  counts: CompletionCounts,
  id: CompletionId,
): CompletionShare {
  const xp = COMPLETION.find((part) => part.id === id)?.xp ?? 0;
  const worth = (counts[id].total * xp * 100) / Math.max(1, maxXp(counts));
  return { earned: worth * doneShare(counts, id), worth };
}

export function badgeAt(level: number): BadgeTier {
  const badge = BADGES.find(({ to }) => level <= to) ?? BADGES.at(-1);
  if (!badge) throw new Error('No level badges are set');
  return badge;
}

export function nextBadgeAt(level: number): BadgeTier | null {
  return BADGES.find(({ from }) => from > level) ?? null;
}

export function nextBadgeText(level: number): string {
  const next = nextBadgeAt(level);
  return next
    ? `${next.name} badge at level ${String(next.from)}.`
    : LEVELS.allDone;
}

export function dressBadge(element: HTMLElement, badge: BadgeTier): void {
  element.dataset.badge = badge.id;
  element.style.setProperty('--art', `url("${badge.art}")`);
}
