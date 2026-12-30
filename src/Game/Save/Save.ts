import { BUFFS } from '../../Config/buffs';
import { CHESTS } from '../../Config/chests';
import { FOOD, RECIPES } from '../../Config/inventory';
import { LESSONS } from '../../Config/lessons';
import { MARKERS, TRAIL } from '../../Config/mainMap';
import { REGIONS } from '../../Config/regions';
import { SAVE_DEFAULTS, SAVE_VERSION } from '../../Config/save';
import { SEASONS } from '../../Config/seasons';
import { SHRINE_KEYS } from '../../Config/shrineKeys';
import { VILLAGES } from '../../Config/villages';
import type { AchievementsSave } from '../../Types/achievements';
import type { BonkieBeaten, BonkiesSave } from '../../Types/bonkies';
import type { BuffId, FoodTrait } from '../../Types/buffs';
import type { ChestsSave } from '../../Types/chests';
import type { ForageSave } from '../../Types/forage';
import type { RegionCardSave } from '../../Types/hud';
import type { HurdlesSave } from '../../Types/hurdleTrial';
import type { DishStack, InventorySave } from '../../Types/inventory';
import type { KiroSave } from '../../Types/kiro';
import type { LessonId, LessonsSave } from '../../Types/lessons';
import type { LoadoutSave } from '../../Types/loadout';
import type {
  ExplorationSave,
  MarkerPin,
  MarkersSave,
  TrailSave,
} from '../../Types/mainMap';
import type { RegionsSave } from '../../Types/regions';
import type {
  BoatSave,
  HuntsSave,
  MountSave,
  PlayerSave,
  SaveData,
  SaveFile,
  SaveSection,
  TimeSave,
} from '../../Types/save';
import type { KeyRoute, ShrineKeysSave } from '../../Types/shrineKeys';
import type { TravelSave } from '../../Types/travel';
import type { VillageSave } from '../../Types/villages';
import type {
  WolfDownedSave,
  WolfFightSave,
  WolvesSave,
} from '../../Types/wolves';
import Exploration from '../Systems/Exploration/Exploration';
import { importLegacySave } from './legacySave';

export default class Save {
  private static readonly KEY = 'remnance.save';
  private static readonly BACKUP_KEY = 'remnance.save.backup'; // a save this build can't read is kept here, never deleted
  private static readonly INTERVAL = 5;
  private static readonly COATS: readonly unknown[] = ['brown', 'grey'];

  private data: SaveData;
  private dirty: boolean;
  private sinceWrite: number;
  private isImported: boolean; // this run converted an earlier release's save
  private isSealed: boolean; // reset for a new game, no more writes before the reload
  private readonly isStored: boolean; // false keeps every change in memory, so a debug test never touches real progress

  public constructor(isStored: boolean) {
    this.isStored = isStored;
    this.isImported = false;
    this.isSealed = false;
    this.data = this.read();
    this.dirty = this.isImported;
    this.sinceWrite = 0;

    this.setListeners();
  }

  public get isDirty(): boolean {
    return this.dirty;
  }

  public get<Section extends SaveSection>(section: Section): SaveData[Section] {
    return this.data[section];
  }

  public set<Section extends SaveSection>(
    section: Section,
    changes: Partial<SaveData[Section]>,
  ): void {
    if (this.isSealed) return;
    this.data = {
      ...this.data,
      [section]: { ...this.data[section], ...changes },
    };
    this.dirty = true;
  }

  public reset(): void {
    this.data = { ...SAVE_DEFAULTS, settings: this.data.settings };
    this.dirty = true;
    this.write();
    this.isSealed = true;
  }

  public update(delta: number): void {
    this.sinceWrite += delta;
    if (this.sinceWrite >= Save.INTERVAL) this.write();
  }

  public destroy(): void {
    this.write();
    window.removeEventListener('pagehide', this.write);
    document.removeEventListener('visibilitychange', this.write);
  }

  private setListeners(): void {
    window.addEventListener('pagehide', this.write);
    document.addEventListener('visibilitychange', this.write);
  }

  private read(): SaveData {
    const text = this.readText();
    if (text === null) {
      const imported = importLegacySave();
      if (!imported) return SAVE_DEFAULTS;
      this.isImported = true;
      return this.withDefaults(imported);
    }

    const file = this.parse(text);
    if (file) return this.withDefaults(file.data);

    this.writeText(Save.BACKUP_KEY, text);
    return SAVE_DEFAULTS;
  }

  private parse(text: string): SaveFile | null {
    try {
      const file = JSON.parse(text) as Partial<SaveFile> | null;
      if (file?.version !== SAVE_VERSION) return null;
      if (typeof file.data !== 'object') return null;
      return { version: file.version, data: file.data ?? {} };
    } catch {
      return null;
    }
  }

  private withDefaults(data: Partial<SaveData>): SaveData {
    return {
      settings: { ...SAVE_DEFAULTS.settings, ...data.settings },
      time: Save.validTime(data.time) ? data.time : null,
      boat: Save.validBoat(data.boat) ? data.boat : null,
      horse: Save.validMount(data.horse) ? data.horse : null,
      bear: Save.validMount(data.bear) ? data.bear : null,
      kiro: Save.validKiro(data.kiro) ? data.kiro : null,
      forage: Save.validForage(data.forage) ? data.forage : null,
      hunts: Save.validHunts(data.hunts),
      wolves: Save.validWolves(data.wolves, data.kiro?.downed),
      bonkies: Save.validBonkies(data.bonkies),
      yuta: {
        hasMet: data.yuta?.hasMet === true,
        hasAgreed: data.yuta?.hasAgreed === true,
        leaveAt: Number.isFinite(data.yuta?.leaveAt)
          ? (data.yuta?.leaveAt ?? null)
          : null,
        hasLeft: data.yuta?.hasLeft === true,
      },
      loadout: Save.validLoadout(data.loadout) ? data.loadout : null,
      regions: Save.validRegions(data.regions) ? data.regions : null,
      player: Save.validPlayer(data.player) ? data.player : null,
      chests: Save.validChests(data.chests),
      hurdles: Save.validHurdles(data.hurdles),
      lessons: Save.validLessons(data.lessons),
      travel: Save.validTravel(data.travel),
      regionCards: Save.validRegionCards(data.regionCards),
      villages: Save.validVillages(data.villages),
      shrineKeys: Save.validShrineKeys(data.shrineKeys),
      objective: {
        pinnedKey: Number.isInteger(data.objective?.pinnedKey)
          ? (data.objective?.pinnedKey ?? null)
          : null,
      },
      markers: Save.validMarkers(data.markers),
      trail: Save.validTrail(data.trail),
      exploration: Save.validExploration(data.exploration),
      inventory: Save.validInventory(data.inventory),
      achievements: Save.validAchievements(data.achievements),
      pets: {
        isTorchOn:
          typeof data.pets?.isTorchOn === 'boolean'
            ? data.pets.isTorchOn
            : SAVE_DEFAULTS.pets.isTorchOn,
      },
    };
  }

  private static validHurdles(hurdles: HurdlesSave | undefined): HurdlesSave {
    const best = hurdles?.best;
    return {
      best:
        typeof best === 'number' && Number.isFinite(best) && best > 0
          ? best
          : null,
    };
  }

  private static validChests(chests: ChestsSave | undefined): ChestsSave {
    const ids = CHESTS.spots.map((spot) => spot.id);
    const isLegacy = chests?.layout !== CHESTS.layout;
    const known = (list: unknown): string[] =>
      Array.isArray(list)
        ? (list as readonly unknown[])
            .filter((id): id is string => typeof id === 'string')
            .map((id) => (isLegacy ? (CHESTS.legacyIds[id] ?? id) : id))
            .filter((id) => ids.includes(id))
        : [];
    return {
      opened: known(chests?.opened),
      unsealed: known(chests?.unsealed),
      layout: CHESTS.layout,
    };
  }

  private static validShrineKeys(
    keys: ShrineKeysSave | undefined,
  ): ShrineKeysSave {
    const isLegacy = keys?.layout !== SHRINE_KEYS.layout;
    const total =
      (isLegacy ? SHRINE_KEYS.legacyPerRegion : SHRINE_KEYS.perRegion) *
      REGIONS.names.length;
    const found: readonly unknown[] = Array.isArray(keys?.found)
      ? keys.found
      : [];
    const routes: readonly unknown[] = Array.isArray(keys?.routesSeen)
      ? keys.routesSeen
      : [];
    const known: readonly unknown[] = ['boat', 'glide', 'climb', 'sky'];
    const ids = [
      ...new Set(
        found.filter(
          (id): id is number =>
            typeof id === 'number' &&
            Number.isInteger(id) &&
            id >= 0 &&
            id < total,
        ),
      ),
    ];
    return {
      found: isLegacy ? Save.remapLegacyKeys(ids) : ids,
      routesSeen: routes.filter((route): route is KeyRoute =>
        known.includes(route),
      ),
      layout: SHRINE_KEYS.layout,
    };
  }

  private static remapLegacyKeys(legacy: readonly number[]): number[] {
    const { perRegion, legacyPerRegion, legacyIds } = SHRINE_KEYS;
    const found: number[] = [];
    for (let region = 0; region < REGIONS.names.length; region++) {
      const ids = [...Array(perRegion).keys()].map(
        (n) => region * perRegion + n,
      );
      const kept = ids.filter((id) => legacy.includes(legacyIds[id] ?? -1));
      const owed =
        legacy.filter((id) => Math.floor(id / legacyPerRegion) === region)
          .length - kept.length;
      const filled = ids
        .filter((id) => !kept.includes(id))
        .slice(0, Math.max(0, owed));
      found.push(...kept, ...filled);
    }
    return found;
  }

  private static validVillages(villages: VillageSave | undefined): VillageSave {
    const seen: readonly unknown[] = Array.isArray(villages?.seen)
      ? villages.seen
      : [];
    return {
      seen: VILLAGES.sites.flatMap(({ id }) => (seen.includes(id) ? [id] : [])),
    };
  }

  private static validRegionCards(
    cards: RegionCardSave | undefined,
  ): RegionCardSave {
    const seen: readonly unknown[] = Array.isArray(cards?.seen)
      ? cards.seen
      : [];
    return {
      seen: seen.filter(
        (region): region is number =>
          typeof region === 'number' &&
          Number.isInteger(region) &&
          region >= 0 &&
          region < REGIONS.titles.length,
      ),
    };
  }

  private static validExploration(
    exploration: ExplorationSave | undefined,
  ): ExplorationSave {
    const segments: readonly unknown[] = Array.isArray(exploration?.segments)
      ? exploration.segments
      : [];
    return {
      segments: segments.filter(
        (segment): segment is number =>
          Number.isInteger(segment) &&
          (segment as number) >= 0 &&
          (segment as number) < Exploration.total,
      ),
    };
  }

  private static validTrail(trail: TrailSave | undefined): TrailSave {
    const points: readonly unknown[] = Array.isArray(trail?.points)
      ? trail.points
      : [];
    const isValid =
      points.length % 2 === 0 &&
      points.every(
        (value) => typeof value === 'number' && Number.isFinite(value),
      );
    return {
      points: isValid ? (points as number[]).slice(-TRAIL.maxPoints * 2) : [],
    };
  }

  private static validInventory(
    inventory: InventorySave | undefined,
  ): InventorySave {
    const ids = FOOD.map((food) => food.id);
    const food: Record<string, number> = {};
    for (const id of ids) {
      const count: unknown = inventory?.food[id];
      if (typeof count === 'number' && Number.isInteger(count) && count > 0) {
        food[id] = count;
      }
    }
    const dishes: readonly unknown[] = Array.isArray(inventory?.dishes)
      ? inventory.dishes
      : [];
    const known: readonly unknown[] = Array.isArray(inventory?.known)
      ? inventory.known
      : [];
    const recipes = RECIPES.map((recipe) => recipe.id);
    const found: readonly unknown[] = Array.isArray(inventory?.found)
      ? inventory.found
      : [];
    const traits: readonly unknown[] = Array.isArray(inventory?.traits)
      ? inventory.traits
      : [];
    const buffIds: readonly string[] = Object.keys(BUFFS.list);
    const traitIds: readonly string[] = [...buffIds, 'wind'];
    return {
      food,
      dishes: dishes
        .filter(
          (dish): dish is DishStack =>
            typeof dish === 'object' &&
            dish !== null &&
            recipes.includes((dish as DishStack).id) &&
            typeof (dish as DishStack).hearts === 'number' &&
            Number.isInteger((dish as DishStack).count) &&
            (dish as DishStack).count > 0 &&
            Array.isArray((dish as DishStack).keys) &&
            (dish as DishStack).keys.every((key) => ids.includes(key)),
        )
        .map((dish) => ({
          ...dish,
          buffs: (Array.isArray(dish.buffs)
            ? (dish.buffs as readonly unknown[])
            : []
          ).filter(
            (id): id is BuffId =>
              typeof id === 'string' && buffIds.includes(id),
          ),
        })),
      known: known.filter(
        (id): id is string => typeof id === 'string' && recipes.includes(id),
      ),
      found: found.filter(
        (id): id is string => typeof id === 'string' && ids.includes(id),
      ),
      traits: traits.filter(
        (id): id is FoodTrait =>
          typeof id === 'string' && traitIds.includes(id),
      ),
      pinned: typeof inventory?.pinned === 'string' ? inventory.pinned : null,
    };
  }

  private static validMarkers(markers: MarkersSave | undefined): MarkersSave {
    const pins: readonly unknown[] = Array.isArray(markers?.pins)
      ? markers.pins
      : [];
    const kinds: readonly string[] = MARKERS.order;
    return {
      pins: pins
        .filter(
          (pin): pin is MarkerPin =>
            typeof pin === 'object' &&
            pin !== null &&
            'kind' in pin &&
            'x' in pin &&
            'z' in pin &&
            typeof pin.kind === 'string' &&
            kinds.includes(pin.kind) &&
            Number.isFinite(pin.x) &&
            Number.isFinite(pin.z),
        )
        .slice(0, MARKERS.max),
    };
  }

  private static validLessons(lessons: LessonsSave | undefined): LessonsSave {
    const ids: readonly string[] = Object.keys(LESSONS.lessons);
    const seen: readonly unknown[] = Array.isArray(lessons?.seen)
      ? lessons.seen
      : [];
    return {
      seen: seen.filter(
        (id): id is LessonId => typeof id === 'string' && ids.includes(id),
      ),
      isWolfWarned: lessons?.isWolfWarned === true,
      isKumaTipped: lessons?.isKumaTipped === true,
      lastPlayed:
        typeof lessons?.lastPlayed === 'number' &&
        Number.isFinite(lessons.lastPlayed)
          ? lessons.lastPlayed
          : null,
    };
  }

  private static validHunts(hunts: HuntsSave | undefined): HuntsSave {
    const now = Date.now();
    const valid: Record<string, number> = {};
    for (const [key, until] of Object.entries(hunts ?? {})) {
      if (Number.isFinite(until) && until > now) valid[key] = until;
    }
    return valid;
  }

  private static validWolves(
    wolves: Partial<WolvesSave> | undefined,
    oldDowned: WolfDownedSave | null | undefined,
  ): WolvesSave {
    const older = oldDowned ? [oldDowned] : [];
    const downed: readonly WolfDownedSave[] = Array.isArray(wolves?.downed)
      ? wolves.downed
      : older;
    const saved: readonly WolfFightSave[] = Array.isArray(wolves?.fights)
      ? wolves.fights
      : [];
    return {
      downed: downed.filter(
        ({ index, x, z, yaw, coat, size }) =>
          Number.isInteger(index) &&
          Save.COATS.includes(coat) &&
          [x, z, yaw, size].every((value) => Number.isFinite(value)),
      ),
      fights: saved.filter(
        ({ index, x, z, yaw, coat, size, mountHits, chips, kiroHits }) =>
          Number.isInteger(index) &&
          Save.COATS.includes(coat) &&
          [x, z, yaw, size, mountHits, chips, kiroHits].every((value) =>
            Number.isFinite(value),
          ),
      ),
    };
  }

  private static validBonkies(
    bonkies: Partial<BonkiesSave> | undefined,
  ): BonkiesSave {
    const beaten: readonly BonkieBeaten[] = Array.isArray(bonkies?.beaten)
      ? bonkies.beaten
      : [];
    return {
      beaten: beaten.filter(
        ({ index, at }) => Number.isInteger(index) && Number.isFinite(at),
      ),
    };
  }

  private static validPlayer(
    player: PlayerSave | null | undefined,
  ): player is PlayerSave {
    if (!player) return false;
    const camera = player.camera;
    const cameraOk =
      camera === null ||
      (Number.isFinite(camera.azimuth) &&
        Number.isFinite(camera.polar) &&
        Number.isFinite(camera.distance));
    return (
      Number.isFinite(player.x) &&
      Number.isFinite(player.y) &&
      Number.isFinite(player.z) &&
      Number.isFinite(player.yaw) &&
      Number.isFinite(player.hearts) &&
      Number.isFinite(player.gold) &&
      cameraOk
    );
  }

  private static validRegions(
    regions: RegionsSave | null | undefined,
  ): regions is RegionsSave {
    return (
      !!regions &&
      Number.isInteger(regions.seed) &&
      Array.isArray(regions.sequence) &&
      Number.isInteger(regions.unlockedCount) &&
      typeof regions.finished === 'boolean'
    );
  }

  private static validAchievements(
    achievements: AchievementsSave | null | undefined,
  ): AchievementsSave | null {
    if (!achievements) return null;
    const season = Object.hasOwn(SEASONS.looks, achievements.season ?? '')
      ? achievements.season
      : null;
    const days = Number.isFinite(achievements.days)
      ? Math.max(0, Math.floor(achievements.days))
      : 0;
    return { season, days };
  }

  private static validTravel(travel: TravelSave | undefined): TravelSave {
    const metres = (value: unknown): number =>
      typeof value === 'number' && Number.isFinite(value) && value > 0
        ? value
        : 0;
    return {
      total: metres(travel?.total),
      onFoot: metres(travel?.onFoot),
      swum: metres(travel?.swum),
    };
  }

  private static validLoadout(
    loadout: LoadoutSave | null | undefined,
  ): loadout is LoadoutSave {
    return (
      !!loadout &&
      Array.isArray(loadout.companions) &&
      Array.isArray(loadout.arrows) &&
      (loadout.gear === undefined || Array.isArray(loadout.gear)) &&
      (loadout.outfits === undefined || Array.isArray(loadout.outfits)) &&
      (loadout.masks === undefined || Array.isArray(loadout.masks)) &&
      (loadout.sticks === undefined || Array.isArray(loadout.sticks)) &&
      (loadout.fresh === undefined || Array.isArray(loadout.fresh)) &&
      (loadout.untried === undefined || Array.isArray(loadout.untried)) &&
      (loadout.lockDay === null || Number.isInteger(loadout.lockDay))
    );
  }

  private static validForage(
    forage: ForageSave | null | undefined,
  ): forage is ForageSave {
    const lands = forage?.goldcap;
    return (
      Array.isArray(lands) &&
      (lands as ForageSave['goldcap']).every(
        (land) =>
          Number.isInteger(land.step) &&
          land.step >= 0 &&
          Number.isFinite(land.readyDay),
      )
    );
  }

  private static validKiro(
    kiro: KiroSave | null | undefined,
  ): kiro is KiroSave {
    if (!kiro) return false;
    const coatOk = kiro.coat === null || Save.COATS.includes(kiro.coat);
    return (
      typeof kiro.isTamed === 'boolean' &&
      coatOk &&
      Number.isFinite(kiro.x) &&
      Number.isFinite(kiro.z) &&
      Number.isFinite(kiro.yaw) &&
      typeof kiro.hasWaitedOnShore === 'boolean'
    );
  }

  private static validBoat(
    boat: BoatSave | null | undefined,
  ): boat is BoatSave {
    if (!boat) return false;
    return (
      Number.isFinite(boat.x) &&
      Number.isFinite(boat.z) &&
      typeof boat.yaw === 'number' &&
      typeof boat.inBoat === 'boolean' &&
      typeof boat.spawn === 'string'
    );
  }

  private static validMount(
    mount: MountSave | null | undefined,
  ): mount is MountSave {
    if (!mount) return false;
    return (
      (mount.isUnlocked === undefined ||
        typeof mount.isUnlocked === 'boolean') &&
      Number.isFinite(mount.x) &&
      Number.isFinite(mount.y) &&
      Number.isFinite(mount.z) &&
      Number.isFinite(mount.yaw) &&
      typeof mount.isRiding === 'boolean' &&
      (mount.wounds === undefined ||
        (Number.isInteger(mount.wounds.bites) &&
          Number.isFinite(mount.wounds.restLeft)))
    );
  }

  private static validTime(
    time: TimeSave | null | undefined,
  ): time is TimeSave {
    if (!time) return false;
    const { hour, dayCount, day, year, lastBloodMoonDay, rainbow } = time;
    const validRainbow =
      !rainbow ||
      (Number.isInteger(rainbow.year) &&
        rainbow.year >= 0 &&
        Number.isInteger(rainbow.count) &&
        rainbow.count >= 0);
    return (
      validRainbow &&
      Number.isFinite(hour) &&
      hour >= 0 &&
      hour < 24 &&
      Number.isInteger(dayCount) &&
      Number.isInteger(day) &&
      day >= 1 &&
      Number.isInteger(year) &&
      year >= 1 &&
      Number.isInteger(lastBloodMoonDay)
    );
  }

  private readText(): string | null {
    try {
      return localStorage.getItem(Save.KEY);
    } catch {
      return null;
    }
  }

  private writeText(key: string, text: string): boolean {
    if (!this.isStored) return true;
    try {
      localStorage.setItem(key, text);
      return true;
    } catch {
      return false;
    }
  }

  private readonly write = (): void => {
    this.sinceWrite = 0;
    if (!this.dirty || this.isSealed) return;
    const file: SaveFile = { version: SAVE_VERSION, data: this.data };
    this.dirty = !this.writeText(Save.KEY, JSON.stringify(file));
  };
}
