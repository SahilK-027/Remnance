import { ARCHERY } from '../../../Config/archery';
import { LOADOUT } from '../../../Config/loadout';
import { MASKS } from '../../../Config/masks';
import { STICK } from '../../../Config/stick';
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
  WeaponId,
} from '../../../Types/loadout';
import type { MaskId } from '../../../Types/masks';
import EventEmitter from '../../Core/EventEmitter';
import { isDebugMode } from '../../Utils/debugMode';

export default class Loadout {
  private readonly companions: Set<CompanionId>;
  private readonly testCompanions: Set<CompanionId>; // free in testing, never saved
  private readonly testArrows: Set<ArrowKind>; // free in testing, never saved
  private readonly fresh: Set<FreshKey>; // earned, not yet seen in the inventory
  private readonly untried: Set<CompanionId>; // earned, never equipped, so they skip the wait
  private readonly day: () => number;
  private lockDay: number | null;
  private resting: CompanionId | null; // unequipped, so she plays alone until she picks one

  private chosen: WeaponId | null;

  public readonly arrows: Set<ArrowKind>;
  public readonly gear: Set<GearId>;
  public readonly outfits: Set<OutfitId>;
  public readonly masks: Set<MaskId>;
  public readonly sticks: Set<string>; // ground spots picked up
  public readonly events: EventEmitter<LoadoutEvents>;
  public readonly isTesting: boolean; // ?mode=debug with testingUnlocked
  public companion: CompanionId | null;
  public outfit: OutfitId;
  public mask: MaskId | null; // worn

  public constructor(save: LoadoutSave | null, day: () => number) {
    this.day = day;
    this.events = new EventEmitter();
    this.isTesting = LOADOUT.testingUnlocked && isDebugMode();
    const companions = (save?.companions ?? LOADOUT.startCompanions).filter(
      (id) => LOADOUT.companions.includes(id),
    );
    const arrows = save?.arrows ?? LOADOUT.startArrows;
    this.testCompanions = new Set(
      this.isTesting
        ? LOADOUT.companions.filter((id) => !companions.includes(id))
        : [],
    );
    this.testArrows = new Set(
      this.isTesting
        ? ARCHERY.kinds.filter((kind) => !arrows.includes(kind))
        : [],
    );
    this.companions = new Set([...companions, ...this.testCompanions]);
    this.arrows = new Set([...arrows, ...this.testArrows]);
    this.gear = new Set(save?.gear ?? LOADOUT.startGear);
    this.outfits = new Set(save?.outfits ?? []);
    this.sticks = new Set(save?.sticks ?? []);
    const masks = save?.masks ?? [];
    this.masks = new Set(
      MASKS.list.flatMap(({ id }) => (masks.includes(id) ? [id] : [])),
    );
    const mask = save?.mask ?? null;
    this.mask = mask && this.masks.has(mask) ? mask : null;
    this.chosen = save?.weapon ?? null;
    const saved = save?.companion ?? null;
    const resting = save?.resting ?? null;
    this.resting = resting && this.companions.has(resting) ? resting : null;
    this.companion =
      saved && this.companions.has(saved)
        ? saved
        : this.resting
          ? null
          : this.firstEarned();
    this.lockDay = save?.lockDay ?? null;
    this.fresh = new Set(save?.fresh ?? []);
    this.untried = new Set(save?.untried ?? []);
    const worn = save?.outfit ?? 'sunny';
    this.outfit = this.hasOutfit(worn) ? worn : 'sunny';
  }

  public get isLocked(): boolean {
    return this.lockDay === this.day();
  }

  public get today(): CompanionId | null {
    return this.companion ?? this.resting;
  }

  public get weapon(): WeaponId | null {
    if (this.chosen && this.hasWeapon(this.chosen)) return this.chosen;
    if (this.hasWeapon('sword')) return 'sword';
    if (this.hasWeapon('stick')) return 'stick';
    if (this.hasWeapon('bone')) return 'bone';
    return this.hasWeapon('bow') ? 'bow' : null;
  }

  public get weapons(): readonly WeaponId[] {
    return LOADOUT.weapons.filter((id) => this.hasWeapon(id));
  }

  public get stickLevel(): number {
    return (
      STICK.levels.filter(({ need }) => need <= this.sticks.size).length - 1
    );
  }

  public get saveState(): LoadoutSave {
    return {
      companion: this.companion,
      lockDay: this.lockDay,
      companions: [...this.companions].filter(
        (id) => !this.testCompanions.has(id),
      ),
      arrows: [...this.arrows].filter((kind) => !this.testArrows.has(kind)),
      gear: [...this.gear],
      outfits: [...this.outfits],
      masks: [...this.masks],
      mask: this.mask,
      sticks: [...this.sticks],
      weapon: this.chosen,
      outfit: this.outfit,
      fresh: [...this.fresh],
      untried: [...this.untried],
      resting: this.resting,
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
    const isFree = this.testCompanions.delete(id);
    if (this.companions.has(id) && !isFree) return false;
    this.companions.add(id);
    this.fresh.add(`companions:${id}`);
    if (this.today === null) this.companion = id;
    else if (this.companion !== id) this.untried.add(id);
    this.events.emit('joined', id);
    this.events.emit('changed');
    return true;
  }

  public loseCompanion(id: CompanionId): void {
    if (!this.companions.has(id) || this.testCompanions.has(id)) return;
    this.untried.delete(id);
    this.fresh.delete(`companions:${id}`);
    if (this.isTesting) this.testCompanions.add(id);
    else {
      this.companions.delete(id);
      if (this.resting === id) this.resting = null;
      if (this.companion === id) this.companion = this.firstEarned();
    }
    this.events.emit('changed');
  }

  public welcome(id: CompanionId): void {
    this.companion = id;
    this.resting = null;
    this.untried.delete(id);
    this.events.emit('changed');
  }

  public loseArrow(kind: ArrowKind): void {
    if (this.arrows.delete(kind)) this.events.emit('changed');
  }

  public earnArrow(kind: ArrowKind): boolean {
    const isFree = this.testArrows.delete(kind);
    if (this.arrows.has(kind) && !isFree) return false;
    this.arrows.add(kind);
    this.fresh.add(`arrows:${kind}`);
    this.events.emit('changed');
    return true;
  }

  public earnGear(id: GearId): boolean {
    if (this.gear.has(id)) return false;
    this.gear.add(id);
    if (id === 'sword') {
      this.chosen = 'sword';
      this.fresh.add('weapons:sword');
    }
    if (id === 'bone') {
      this.chosen ??= 'bone';
      this.fresh.add('weapons:bone');
    }
    if (id === 'bow') this.chosen = 'bow';
    this.events.emit('changed');
    return true;
  }

  public loseGear(id: GearId): void {
    if (this.gear.delete(id)) this.events.emit('changed');
  }

  public hasWeapon(id: WeaponId): boolean {
    return id === 'stick' ? this.sticks.size > 0 : this.gear.has(id);
  }

  public equip(id: WeaponId): void {
    if (!this.hasWeapon(id) || this.weapon === id) return;
    this.chosen = id;
    this.events.emit('changed');
  }

  public earnStick(spot: string): void {
    const { stickLevel } = this;
    this.sticks.add(spot);
    this.chosen ??= 'stick';
    if (this.stickLevel > stickLevel) this.fresh.add('weapons:stick');
    this.events.emit('changed');
  }

  public loseSticks(): void {
    this.sticks.clear();
    this.events.emit('changed');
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

  public earnMask(id: MaskId): boolean {
    if (this.masks.has(id)) return false;
    this.masks.add(id);
    this.fresh.add(`masks:${id}`);
    this.events.emit('changed');
    return true;
  }

  public loseMasks(): void {
    for (const { id } of MASKS.list) this.fresh.delete(`masks:${id}`);
    this.masks.clear();
    this.wearMask(null);
    this.events.emit('changed');
  }

  public wearMask(id: MaskId | null): void {
    if (this.mask === id || (id && !this.masks.has(id))) return;
    this.mask = id;
    this.events.emit('masked', id);
    this.events.emit('changed');
  }

  public canChoose(id: CompanionId): boolean {
    return (
      this.companions.has(id) &&
      this.companion !== id &&
      (!this.isLocked || this.untried.has(id) || this.resting === id)
    );
  }

  public choose(id: CompanionId): CompanionChoice {
    if (!this.companions.has(id)) return 'unavailable';
    if (this.companion === id) return 'same';
    if (!this.canChoose(id)) return 'locked';
    if (this.resting !== id) this.lockDay = this.day();
    this.companion = id;
    this.resting = null;
    this.untried.delete(id);
    this.events.emit('changed');
    return 'ok';
  }

  public unequip(): void {
    if (this.companion === null) return;
    this.resting = this.companion;
    this.companion = null;
    this.events.emit('changed');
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
