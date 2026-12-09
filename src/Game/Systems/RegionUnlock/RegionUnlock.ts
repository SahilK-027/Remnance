import { REGIONS } from '../../../Config/regions';
import type {
  RegionNagStep,
  RegionsSave,
  RegionUnlockEvents,
} from '../../../Types/regions';
import EventEmitter from '../../Core/EventEmitter';
import Regions from '../../Sim/Regions/Regions';
import { seededRandom } from '../../Utils/random';

export default class RegionUnlock {
  private static readonly SEED_RANGE = 0xffffffff;

  private readonly adjacency: readonly (readonly number[])[];
  private readonly count: number;
  private readonly seed: number;
  private readonly openRegions: readonly number[]; // shrines with a built trial while pinned
  private openPairs: Set<string>;
  private unlockedCount: number;
  private finished: boolean;
  private nagShown: boolean;
  private nagOpenValue: boolean;

  public readonly sequence: readonly number[];
  public readonly events: EventEmitter<RegionUnlockEvents>;

  public constructor(
    save: RegionsSave | null,
    adjacency: readonly (readonly number[])[],
  ) {
    this.adjacency = adjacency;
    this.count = adjacency.length;
    this.events = new EventEmitter();
    this.openRegions = REGIONS.unlock.openRegions;

    const valid = save && this.fits(save) ? save : null;
    this.seed = valid?.seed ?? this.freshSeed();
    this.sequence = valid?.sequence ?? this.generateSequence(this.seed);
    this.unlockedCount = valid?.unlockedCount ?? 1;
    this.finished = (valid?.finished ?? false) && this.allUnlocked;
    this.openPairs = this.computeOpenPairs();
    this.nagShown = valid?.nagShown ?? false;
    this.nagOpenValue = valid?.nagOpen ?? false;
  }

  public get saveState(): RegionsSave {
    return {
      seed: this.seed,
      sequence: this.sequence,
      unlockedCount: this.unlockedCount,
      finished: this.finished,
      nagShown: this.nagShown,
      nagOpen: this.nagOpenValue,
    };
  }

  public get isNagOpen(): boolean {
    return this.nagOpenValue;
  }

  public get unlocked(): readonly number[] {
    return this.sequence.slice(0, this.unlockedCount);
  }

  public get frontier(): number {
    return this.sequence[this.unlockedCount - 1] ?? 0;
  }

  public get next(): number | null {
    return this.sequence[this.unlockedCount] ?? null;
  }

  public get allUnlocked(): boolean {
    return this.unlockedCount >= this.sequence.length;
  }

  public get isComplete(): boolean {
    return this.allUnlocked && this.finished;
  }

  public get openPairKeys(): ReadonlySet<string> {
    return this.openPairs;
  }

  public isUnlocked(region: number): boolean {
    const index = this.sequence.indexOf(region);
    return index >= 0 && index < this.unlockedCount;
  }

  public isWoken(region: number): boolean {
    const index = this.sequence.indexOf(region);
    if (this.finished && index === this.sequence.length - 1) return true;
    return index >= 0 && index < this.unlockedCount - 1;
  }

  public isSealed(region: number): boolean {
    return REGIONS.unlock.pinned && !this.openRegions.includes(region);
  }

  public skipClaim(): RegionNagStep {
    if (!this.nagShown) {
      this.nagShown = true;
      return 'toast';
    }
    this.nagOpenValue = true;
    return 'badge';
  }

  public unlockNext(): number | null {
    if (this.allUnlocked) return null;
    this.nagOpenValue = false;
    const before = this.openPairs;
    this.unlockedCount++;
    this.openPairs = this.computeOpenPairs();
    const region = this.frontier;
    const openedPairs = [...this.openPairs].filter((key) => !before.has(key));
    this.events.emit('unlock', { region, openedPairs });
    return region;
  }

  public finish(): boolean {
    if (!this.allUnlocked || this.finished) return false;
    this.finished = true;
    this.nagOpenValue = false;
    this.events.emit('finish', { region: this.frontier });
    return true;
  }

  private fits(save: RegionsSave): boolean {
    const { sequence, unlockedCount } = save;
    const count = this.count;
    const shapeOk =
      sequence.length === count &&
      new Set(sequence).size === count &&
      sequence.every(
        (region) => Number.isInteger(region) && region >= 0 && region < count,
      ) &&
      unlockedCount >= 1 &&
      unlockedCount <= count;
    const { pinned, seed, startRegion } = REGIONS.unlock;
    const pinOk =
      !pinned || (save.seed === seed && sequence[0] === startRegion);
    return shapeOk && pinOk;
  }

  private freshSeed(): number {
    return REGIONS.unlock.pinned
      ? REGIONS.unlock.seed
      : Math.floor(Math.random() * RegionUnlock.SEED_RANGE);
  }

  private computeOpenPairs(): Set<string> {
    const open = new Set<string>();
    const unlocked = this.unlocked;
    for (const a of unlocked) {
      for (const b of this.adjacency[a] ?? []) {
        if (unlocked.includes(b)) open.add(Regions.pairKey(a, b));
      }
    }
    return open;
  }

  private followsAdjacency(order: readonly number[]): boolean {
    return (
      order.length === this.count &&
      order.every(
        (region, index) =>
          index === 0 ||
          (this.adjacency[region] ?? []).some((neighbour) =>
            order.slice(0, index).includes(neighbour),
          ),
      )
    );
  }

  private generateSequence(seed: number): number[] {
    const random = seededRandom(seed);
    const count = this.count;
    const first = Math.floor(random() * count);
    const { pinned, order, startRegion } = REGIONS.unlock;
    if (pinned && this.followsAdjacency(order)) return [...order];

    const sequence = [pinned ? startRegion : first];
    const unlocked = new Set(sequence);
    while (sequence.length < count) {
      const recent = sequence[sequence.length - 1] ?? 0;
      let candidates = (this.adjacency[recent] ?? []).filter(
        (region) => !unlocked.has(region),
      );
      if (candidates.length === 0) {
        const around = new Set<number>();
        for (const region of unlocked) {
          for (const neighbour of this.adjacency[region] ?? []) {
            if (!unlocked.has(neighbour)) around.add(neighbour);
          }
        }
        candidates = [...around];
      }
      const pick = candidates[Math.floor(random() * candidates.length)];
      if (pick === undefined) break;
      sequence.push(pick);
      unlocked.add(pick);
    }
    return sequence;
  }
}
