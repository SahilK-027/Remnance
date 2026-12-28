import { FIELD_NOTICES } from '../../../Config/hud';
import { REGIONS } from '../../../Config/regions';
import type RegionUnlock from '../RegionUnlock/RegionUnlock';

export function lockedLandText(
  here: number,
  ahead: number,
  unlock: RegionUnlock,
): string | null {
  const before = unlock.sequence[unlock.sequence.indexOf(ahead) - 1];
  if (
    before === undefined ||
    unlock.isUnlocked(ahead) ||
    !unlock.isUnlocked(here)
  )
    return null;
  return FIELD_NOTICES.wallLocked
    .replace('{shrine}', REGIONS.names[before] ?? '')
    .replace('{region}', REGIONS.titles[ahead] ?? '');
}
