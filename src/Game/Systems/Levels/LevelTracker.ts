import { COMPLETION, LEVELS } from '../../../Config/journey';
import type {
  CompletionCounts,
  LevelTrackerEvents,
} from '../../../Types/journey';
import EventEmitter from '../../Core/EventEmitter';
import { gameLevel } from '../../Utils/gameProgress';

export default class LevelTracker {
  private readonly count: () => CompletionCounts;
  private counts: CompletionCounts | null; // null until the first check, so a loaded save does not replay its levels
  private checkLeft: number;

  public readonly events: EventEmitter<LevelTrackerEvents>;

  public constructor(count: () => CompletionCounts) {
    this.count = count;
    this.counts = null;
    this.checkLeft = 0;
    this.events = new EventEmitter();
  }

  public update(delta: number): void {
    this.checkLeft -= delta;
    if (this.checkLeft > 0) return;
    this.checkLeft = LEVELS.checkEvery;
    const before = this.counts;
    const counts = this.count();
    this.counts = counts;
    if (
      before &&
      COMPLETION.some(({ id }) => counts[id].done !== before[id].done)
    )
      this.events.emit('changed', counts);
    const to = gameLevel(counts);
    const from = before ? gameLevel(before) : to;
    if (before && to > from) {
      const news = LevelTracker.news(before, counts);
      this.events.emit('gained', { from, to, news });
    } else if (!before || to < from) this.events.emit('set', to);
  }

  public destroy(): void {
    this.events.destroy();
  }

  private static news(
    before: CompletionCounts,
    after: CompletionCounts,
  ): string {
    let news = '';
    let most = 0;
    for (const part of COMPLETION) {
      const gained = (after[part.id].done - before[part.id].done) * part.xp;
      if (gained <= most) continue;
      most = gained;
      news = part.news;
    }
    return news;
  }
}
