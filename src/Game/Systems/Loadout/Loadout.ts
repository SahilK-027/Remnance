import { ARCHERY } from '../../../Config/archery';
import { LOADOUT } from '../../../Config/loadout';
import type { ArrowKind } from '../../../Types/archery';
import type {
  CompanionChoice,
  CompanionId,
  FreshCategory,
  FreshKey,
  GearId,
  LoadoutEvents,
  LoadoutSave,
  OutfitId,
} from '../../../Types/loadout';
import EventEmitter from '../../Core/EventEmitter';
import { isDebugMode } from '../../Utils/debugMode';

export default class Loadout {
  private readonly companions: Set<CompanionId>;
  private readonly fresh: Set<FreshKey>; // earned, not yet seen in the inventory
  private readonly day: () => number;
  private lockDay: number | null;

  public readonly arrows: Set<ArrowKind>;
  public readonly gear: Set<GearId>;
  public readonly outfits: Set<OutfitId>;
  public readonly events: EventEmitter<LoadoutEvents>;
  public readonly isTesting: boolean; // ?mode=debug with testingUnlocked
  public companion: CompanionId | null;
  public outfit: OutfitId;

  public constructor(save: LoadoutSave | null, day: () => number) {
    this.day = day;
    this.events = new EventEmitter();
    this.isTesting = LOADOUT.testingUnlocked && isDebugMode();
    const testing = this.isTesting
      ? LOADOUT.companions.filter((id) => id !== 'kiro')
      : [];
    this.companions = new Set([
      ...(save?.companions ?? LOADOUT.startCompanions),
      ...testing,
    ]);
    this.arrows = new Set([
      ...(save?.arrows ?? LOADOUT.startArrows),
      ...(this.isTesting ? ARCHERY.kinds : []),
    ]);
    this.gear = new Set(save?.gear ?? LOADOUT.startGear);
    this.outfits = new Set(save?.outfits ?? []);
    const saved = save?.companion ?? null;
    this.companion =
      saved && this.companions.has(saved) ? saved : this.firstEarned();
    this.lockDay = save?.lockDay ?? null;
    this.fresh = new Set(save?.fresh ?? []);
    const worn = save?.outfit ?? 'sunny';
    this.outfit = this.hasOutfit(worn) ? worn : 'sunny';
  }

  public get bird(): CompanionId | null {
    return this.companion && LOADOUT.birds.includes(this.companion)
      ? this.companion
      : null;
  }

  public get isLocked(): boolean {
    return this.companion !== null && this.lockDay === this.day();
  }

  public get saveState(): LoadoutSave {
    return {
      companion: this.companion,
      lockDay: this.lockDay,
      companions: [...this.companions],
      arrows: [...this.arrows],
      gear: [...this.gear],
      outfits: [...this.outfits],
      outfit: this.outfit,
      fresh: [...this.fresh],
    };
  }

  public isFresh(category: FreshCategory, id: string): boolean {
    return this.fresh.has(`${category}:${id}`);
  }

  public hasFresh(category: FreshCategory | null = null): boolean {
    if (!category) return this.fresh.size > 0;
    return [...this.fresh].some((key) => key.startsWith(`${category}:`));
  }

  public markSeen(category: FreshCategory): void {
    let isChanged = false;
    for (const key of this.fresh)
      if (key.startsWith(`${category}:`)) isChanged = this.fresh.delete(key);
    if (isChanged) this.events.emit('changed');
  }

  public hasCompanion(id: CompanionId): boolean {
    return this.companions.has(id);
  }

  public earnCompanion(id: CompanionId): boolean {
    if (this.companions.has(id)) return false;
    this.companions.add(id);
    this.fresh.add(`companions:${id}`);
    this.companion ??= id;
    this.events.emit('joined', id);
    this.events.emit('changed');
    return true;
  }

  public loseArrow(kind: ArrowKind): void {
    if (this.arrows.delete(kind)) this.events.emit('changed');
  }

  public earnArrow(kind: ArrowKind): boolean {
    if (this.arrows.has(kind)) return false;
    this.arrows.add(kind);
    this.fresh.add(`arrows:${kind}`);
    this.events.emit('changed');
    return true;
  }

  public earnGear(id: GearId): boolean {
    if (this.gear.has(id)) return false;
    this.gear.add(id);
    this.events.emit('changed');
    return true;
  }

  public loseGear(id: GearId): void {
    if (this.gear.delete(id)) this.events.emit('changed');
  }

  public hasOutfit(id: OutfitId): boolean {
    return LOADOUT.startOutfits.includes(id) || this.outfits.has(id);
  }

  public earnOutfit(id: OutfitId): boolean {
    if (this.hasOutfit(id)) return false;
    this.outfits.add(id);
    this.fresh.add(`outfits:${id}`);
    this.events.emit('outfit', id);
    this.events.emit('changed');
    return true;
  }

  public wear(id: OutfitId): boolean {
    if (!this.hasOutfit(id) || this.outfit === id) return false;
    this.outfit = id;
    this.events.emit('worn', id);
    this.events.emit('changed');
    return true;
  }

  public choose(id: CompanionId): CompanionChoice {
    if (!this.companions.has(id)) return 'unavailable';
    if (this.companion === id) return 'same';
    if (this.isLocked) return 'locked';
    this.companion = id;
    this.lockDay = this.day();
    this.events.emit('changed');
    return 'ok';
  }

  public unlockDay(): void {
    this.lockDay = null;
  }

  public destroy(): void {
    this.events.destroy();
  }

  private firstEarned(): CompanionId | null {
    return LOADOUT.companions.find((id) => this.companions.has(id)) ?? null;
  }
}
