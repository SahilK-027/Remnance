import { BONE } from './bone';
import { CHESTS } from './chests';
import { FOOD } from './inventory';
import { INVENTORY_COMPANIONS } from './inventoryMenu';
import { MASKS } from './masks';
import { REGIONS } from './regions';
import { SHRINE_KEYS } from './shrineKeys';
import { STICK } from './stick';

const KEY_COUNTS = [...Array(SHRINE_KEYS.perRegion).keys()].map(
  (index) => index + 1,
);

export const CARD_PICTURES: readonly string[] = [
  ...[...REGIONS.names.keys()].flatMap((region) =>
    KEY_COUNTS.map((count) =>
      SHRINE_KEYS.ringArt
        .replace('{region}', String(region))
        .replace('{found}', String(count)),
    ),
  ),
  ...STICK.levels.map(({ card }) => card.art),
  ...Object.values(CHESTS.cards).map(({ art }) => art),
  ...INVENTORY_COMPANIONS.map(({ icon }) => icon),
  BONE.card.art,
  ...MASKS.list.map(({ id }) => MASKS.art.replace('{id}', id)),
  ...FOOD.map(({ icon }) => icon),
]; // loaded once the game is ready, in this order, so a card never waits for its picture
