import { BUFFS } from '../../../Config/buffs';
import type {
  BuffFit,
  BuffId,
  BuffTimes,
  PlayerBuffsEvents,
} from '../../../Types/buffs';
import EventEmitter from '../../Core/EventEmitter';

export default class PlayerBuffs {
  private readonly left: Map<BuffId, number>; // time left per active buff
  private readonly using: Set<BuffId>; // active buffs changing a stat this frame

  public readonly events: EventEmitter<PlayerBuffsEvents>;

  public constructor() {
    this.left = new Map();
    this.using = new Set();
    this.events = new EventEmitter();
  }

  public get active(): ReadonlyMap<BuffId, number> {
    return this.left;
  }

  public get inUse(): ReadonlySet<BuffId> {
    return this.using;
  }

  public has(id: BuffId): boolean {
    return this.left.has(id);
  }

  public scale(id: BuffId): number {
    return this.left.has(id) ? BUFFS.list[id].scale : 1;
  }

  public fit(times: BuffTimes): BuffFit {
    const kept: BuffId[] = [];
    const dropped: BuffId[] = [];
    let free = BUFFS.maxActive - this.left.size;
    for (const id of Object.keys(times) as BuffId[]) {
      if (this.left.has(id)) kept.push(id);
      else if (free > 0) {
        kept.push(id);
        free--;
      } else dropped.push(id);
    }
    return { kept, dropped };
  }

  public add(times: BuffTimes, source: string): BuffFit {
    const fit = this.fit(times);
    for (const id of fit.kept) {
      const time = Math.max(times[id] ?? 0, this.left.get(id) ?? 0);
      this.left.set(id, time);
      this.events.emit('added', { id, time, source });
    }
    return fit;
  }

  public use(id: BuffId, isUsing: boolean): void {
    if (isUsing && this.left.has(id)) this.using.add(id);
    else this.using.delete(id);
  }

  public trigger(id: BuffId): void {
    if (this.left.has(id)) this.events.emit('triggered', id);
  }

  public clear(): void {
    this.using.clear();
    this.left.clear();
    this.events.emit('cleared');
  }

  public update(delta: number): void {
    for (const [id, time] of this.left) {
      const next = time - delta;
      if (next <= 0) this.end(id);
      else this.left.set(id, next);
    }
  }

  public destroy(): void {
    this.left.clear();
    this.events.destroy();
  }

  private end(id: BuffId): void {
    this.left.delete(id);
    this.using.delete(id);
    this.events.emit('ended', id);
  }
}
