import { BOAT } from '../../Config/boat';
import { LESSONS } from '../../Config/lessons';
import { PLAYER } from '../../Config/player';
import { LEGACY_SAVE } from '../../Config/save';
import type { ArrowKind } from '../../Types/archery';
import type {
  LegacyDish,
  LegacyDowned,
  LegacyInventory,
  LegacyMarker,
  LegacyPlayer,
  LegacyRegions,
  LegacySettings,
  LegacyTime,
  LegacyTrailPoint,
  LegacyWolves,
} from '../../Types/legacySave';
import type { LessonId } from '../../Types/lessons';
import type { CompanionId, OutfitId } from '../../Types/loadout';
import type { QualityChoice } from '../../Types/quality';
import type { SaveData } from '../../Types/save';

function readText(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function readKey(key: string): unknown {
  const text = readText(key);
  if (text === null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function readObject<Shape>(key: string): Partial<Shape> | null {
  const value = readKey(key);
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value
    : null;
}

function readList(key: string): readonly unknown[] {
  const value = readKey(key);
  return Array.isArray(value) ? value : [];
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function integers(list: readonly unknown[] | undefined): number[] {
  return (list ?? []).filter((value): value is number =>
    Number.isInteger(value),
  );
}

function strings(list: readonly unknown[] | undefined): string[] {
  return (list ?? []).filter(
    (value): value is string => typeof value === 'string',
  );
}

function hasLegacySave(): boolean {
  return LEGACY_SAVE.progressKeys.some((key) => readText(key) !== null);
}

function importSettings(): Partial<SaveData['settings']> {
  const keys = LEGACY_SAVE.keys;
  const settings = readObject<LegacySettings>(keys.settings) ?? {};
  const tier = LEGACY_SAVE.qualityTiers[settings.quality ?? ''];
  const quality: QualityChoice =
    settings.qv === LEGACY_SAVE.chosenQualityMark && tier ? tier : 'auto';
  const foliage = LEGACY_SAVE.foliage.find((id) => id === settings.foliage);
  return {
    qualityPicked: settings.qpicked === true,
    quality,
    ...(foliage ? { foliage } : {}),
    ...(settings.minimap === 'fixed' || settings.minimap === 'rotate'
      ? { minimap: settings.minimap }
      : {}),
    introSeen: readText(keys.introSeen) === LEGACY_SAVE.seenMark,
    endingSeen: readText(keys.endingSeen) === LEGACY_SAVE.seenMark,
  };
}

function importTime(): SaveData['time'] {
  const time = readObject<LegacyTime>(LEGACY_SAVE.keys.time);
  if (
    !time ||
    !isNumber(time.hour) ||
    !Number.isInteger(time.day) ||
    !Number.isInteger(time.year)
  )
    return null;
  const dayCount = Number.isInteger(time.dayCount) ? (time.dayCount ?? 0) : 0;
  return {
    hour: time.hour,
    dayCount,
    day: time.day ?? 1,
    year: time.year ?? 1,
    lastBloodMoonDay: Number.isInteger(time.lastBloodMoonDay)
      ? (time.lastBloodMoonDay ?? dayCount)
      : dayCount,
    rainbow: null,
  };
}

function importAchievements(): SaveData['achievements'] {
  const season = readObject<LegacyTime>(LEGACY_SAVE.keys.time)?.extra?.season;
  if (!season) return null;
  return {
    season: season.name ?? null,
    days: isNumber(season.days) ? season.days : 0,
  } as SaveData['achievements'];
}

function importPlayer(): SaveData['player'] {
  const keys = LEGACY_SAVE.keys;
  const position = readObject<LegacyPlayer>(keys.player);
  if (
    !position ||
    !isNumber(position.x) ||
    !isNumber(position.y) ||
    !isNumber(position.z)
  )
    return null;
  const vitals = readObject<{ hp: number; gold: number }>(keys.vitals);
  const hasCamera =
    isNumber(position.camAzimuth) &&
    isNumber(position.camPolar) &&
    isNumber(position.camDistance);
  return {
    x: position.x,
    y: position.y,
    z: position.z,
    yaw: isNumber(position.rotation) ? position.rotation : 0,
    hearts:
      isNumber(vitals?.hp) && vitals.hp > 0
        ? Math.min(vitals.hp, PLAYER.health.max)
        : PLAYER.health.max,
    gold: isNumber(vitals?.gold)
      ? Math.min(Math.max(vitals.gold, 0), 1) * PLAYER.health.goldMax
      : 0,
    camera: hasCamera
      ? {
          azimuth: position.camAzimuth ?? 0,
          polar: position.camPolar ?? 0,
          distance: position.camDistance ?? 0,
        }
      : null,
  };
}

function importBoat(inBoat: boolean): SaveData['boat'] {
  const boat = readObject<{ x: number; z: number; yaw: number; spawn: string }>(
    LEGACY_SAVE.keys.boat,
  );
  if (!boat || !isNumber(boat.x) || !isNumber(boat.z)) return null;
  return {
    x: boat.x,
    z: boat.z,
    yaw: isNumber(boat.yaw) ? boat.yaw : 0,
    inBoat,
    spawn: boat.spawn === LEGACY_SAVE.boatSpawn ? BOAT.position.join(',') : '',
  };
}

function importDowned(downed: Partial<LegacyDowned> | undefined) {
  if (
    !downed ||
    !Number.isInteger(downed.idx) ||
    !isNumber(downed.x) ||
    !isNumber(downed.z)
  )
    return null;
  return {
    index: downed.idx ?? 0,
    x: downed.x,
    z: downed.z,
    yaw: isNumber(downed.yaw) ? downed.yaw : 0,
    coat: downed.coat ?? 'brown',
    size: isNumber(downed.sizeMul) ? downed.sizeMul : 1,
    at: isNumber(downed.at) ? downed.at : 0,
  };
}

function importKiro(wolves: Partial<LegacyWolves> | null): SaveData['kiro'] {
  if (!wolves) return null;
  return {
    isTamed: wolves.kiroTamed === true,
    coat: wolves.kiroCoat ?? null,
    x: wolves.kiro?.x ?? 0,
    z: wolves.kiro?.z ?? 0,
    yaw: wolves.kiro?.yaw ?? 0,
    hasWaitedOnShore: wolves.flags?.shoreToast === true,
    downed: importDowned(wolves.downed),
  };
}

function importLoadout(isKiroTamed: boolean): SaveData['loadout'] {
  const keys = LEGACY_SAVE.keys;
  const loadout = readObject<{
    companion: string | null;
    lockDay: number | null;
    pets: readonly unknown[];
    arrows: readonly unknown[];
  }>(keys.loadout);
  const skins = readObject<{ unlocked: readonly unknown[]; current: string }>(
    keys.skins,
  );
  if (!loadout && !skins) return null;
  const companions = strings(loadout?.pets) as CompanionId[];
  if (isKiroTamed && !companions.includes('kiro')) companions.push('kiro');
  const outfitOf = (skin: string): OutfitId =>
    (skin === LEGACY_SAVE.defaultSkin ? 'sunny' : skin) as OutfitId;
  const outfits = strings(skins?.unlocked)
    .filter((skin) => skin !== LEGACY_SAVE.defaultSkin)
    .map(outfitOf);
  const companion = loadout?.companion as CompanionId | null | undefined;
  return {
    companion:
      companion && companions.includes(companion)
        ? companion
        : (companions[0] ?? null),
    lockDay: Number.isInteger(loadout?.lockDay)
      ? (loadout?.lockDay ?? null)
      : null,
    companions,
    arrows: strings(loadout?.arrows) as ArrowKind[],
    gear: LEGACY_SAVE.gear,
    outfits,
    outfit: outfitOf(skins?.current ?? LEGACY_SAVE.defaultSkin),
  };
}

function importInventory(): Partial<SaveData['inventory']> {
  const inventory = readObject<LegacyInventory>(LEGACY_SAVE.keys.inventory);
  if (!inventory) return {};
  const food: Record<string, number> = {};
  for (const [id, count] of Object.entries(
    inventory as Readonly<Record<string, unknown>>,
  )) {
    if (Number.isInteger(count) && (count as number) > 0)
      food[id] = count as number;
  }
  if (!food.rawFish && Array.isArray(inventory.koi))
    food.rawFish = integers(inventory.koi).reduce(
      (sum, count) => sum + count,
      0,
    );
  const dishes = (Array.isArray(inventory.dishes) ? inventory.dishes : [])
    .filter(
      (dish): dish is LegacyDish => typeof dish === 'object' && dish !== null,
    )
    .map((dish) => ({
      id: dish.id,
      hearts: dish.hearts,
      keys: dish.keys,
      buffs: [],
      count: dish.n,
    }));
  return {
    food,
    dishes,
    known: strings(inventory.known),
    found: [],
    traits: [],
    pinned: null,
  };
}

function importMarkers(): SaveData['markers'] {
  const pins = readList(LEGACY_SAVE.keys.markers)
    .filter(
      (pin): pin is LegacyMarker =>
        typeof pin === 'object' && pin !== null && 'id' in pin,
    )
    .filter((pin) => pin.id !== 'forage')
    .map((pin) => ({ kind: pin.id, x: pin.x, z: pin.z }));
  return { pins } as unknown as SaveData['markers'];
}

function importTrail(): SaveData['trail'] {
  const trail = readObject<{ points: readonly unknown[] }>(
    LEGACY_SAVE.keys.trail,
  );
  const points: number[] = [];
  for (const point of trail?.points ?? []) {
    const { x, z } = (point ?? {}) as Partial<LegacyTrailPoint>;
    if (isNumber(x) && isNumber(z)) points.push(x, z);
  }
  return { points };
}

function importRegions(regions: Partial<LegacyRegions> | null) {
  if (!regions) return {};
  return {
    regions: {
      seed: regions.seed ?? 0,
      sequence: integers(regions.sequence),
      unlockedCount: regions.unlockedCount ?? 1,
      finished: regions.finished === true,
      nagShown: regions.shrineNagShown === true,
    },
    travel: {
      total: regions.travel?.total ?? 0,
      onFoot: regions.travel?.onFoot ?? 0,
      swum: regions.travel?.swum ?? 0,
    },
  } as Pick<SaveData, 'regions' | 'travel'>;
}

export function importLegacySave(): Partial<SaveData> | null {
  if (!hasLegacySave()) return null;
  const keys = LEGACY_SAVE.keys;
  const regions = readObject<LegacyRegions>(keys.regions);
  const wolves = readObject<LegacyWolves>(keys.wolves);
  const position = readObject<LegacyPlayer>(keys.player);
  const tracked = readKey(keys.tracked);
  return {
    settings: importSettings() as SaveData['settings'],
    time: importTime(),
    achievements: importAchievements(),
    player: importPlayer(),
    boat: importBoat(position?.inBoat === true),
    kiro: importKiro(wolves),
    loadout: importLoadout(wolves?.kiroTamed === true),
    hunts: (readObject<SaveData['hunts']>(keys.hunts) ??
      {}) as SaveData['hunts'],
    inventory: importInventory() as SaveData['inventory'],
    markers: importMarkers(),
    trail: importTrail(),
    ...importRegions(regions),
    shrineKeys: {
      found: integers(regions?.keys),
      routesSeen: strings(
        readList(keys.routesSeen),
      ) as SaveData['shrineKeys']['routesSeen'],
    },
    regionCards: { seen: integers(readList(keys.regionCards)) },
    objective: {
      pinnedKey: Number.isInteger(tracked) ? (tracked as number) : null,
    },
    lessons: {
      seen: (Object.keys(LESSONS.lessons) as LessonId[]).filter(
        (id) => !LEGACY_SAVE.newLessons.includes(id),
      ),
      isWolfWarned: wolves?.flags?.firstWolf === true,
      isKumaTipped: false,
      lastPlayed: null,
    },
    pets: { isTorchOn: readText(keys.torch) !== LEGACY_SAVE.torchOff },
  };
}
