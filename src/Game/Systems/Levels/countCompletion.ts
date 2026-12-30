import { ARCHERY } from '../../../Config/archery';
import { CHESTS } from '../../../Config/chests';
import { RECIPES } from '../../../Config/inventory';
import {
  INVENTORY_COMPANIONS,
  INVENTORY_OUTFITS,
} from '../../../Config/inventoryMenu';
import { SIDE_QUESTS } from '../../../Config/journey';
import { LOADOUT } from '../../../Config/loadout';
import { MASKS } from '../../../Config/masks';
import { REGIONS } from '../../../Config/regions';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import { STICK } from '../../../Config/stick';
import type {
  CompletionCounts,
  CompletionSources,
} from '../../../Types/journey';
import Exploration from '../Exploration/Exploration';

export function countCompletion({
  regionUnlock,
  shrineKeys,
  chests,
  loadout,
  inventory,
  exploration,
  isQuestDone,
}: CompletionSources): CompletionCounts {
  const earned = loadout?.saveState;
  const count = <T>(all: readonly T[], isDone: (one: T) => boolean) => ({
    done: all.filter(isDone).length,
    total: all.length,
  });
  const gearCount = count(
    ['bow', 'sword'] as const,
    (id) => loadout?.gear.has(id) ?? false,
  );
  const stickCount = count(
    STICK.ground.spots,
    ({ id }) => loadout?.sticks.has(id) ?? false,
  );
  return {
    shrines: count(
      regionUnlock?.sequence ?? [],
      (region) => regionUnlock?.isWoken(region) ?? false,
    ),
    quests: count(SIDE_QUESTS, ({ id }) => isQuestDone(id)),
    keys: {
      done: shrineKeys?.saveState.found.length ?? 0,
      total: SHRINE_KEYS.perRegion * REGIONS.names.length,
    },
    chests: count(CHESTS.spots, ({ id }) => chests?.isOpened(id) ?? false),
    companions: count(
      INVENTORY_COMPANIONS,
      ({ id }) => earned?.companions.includes(id) ?? false,
    ),
    weapons: {
      done: stickCount.done + gearCount.done,
      total: stickCount.total + gearCount.total,
    },
    arrows: count(
      ARCHERY.kinds.filter((kind) => !LOADOUT.startArrows.includes(kind)),
      (kind) => earned?.arrows.includes(kind) ?? false,
    ),
    outfits: count(
      INVENTORY_OUTFITS.filter(({ id }) => !LOADOUT.startOutfits.includes(id)),
      ({ id }) => loadout?.hasOutfit(id) ?? false,
    ),
    masks: count(MASKS.list, ({ id }) => loadout?.masks.has(id) ?? false),
    recipes: count(RECIPES, ({ id }) => inventory.isKnown(id)),
    explored: { done: exploration.count, total: Exploration.total },
  };
}
