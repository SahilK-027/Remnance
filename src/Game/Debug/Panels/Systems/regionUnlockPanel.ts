import type { FolderApi } from 'tweakpane';
import { REGIONS } from '../../../../Config/regions';
import type RegionUnlock from '../../../Systems/RegionUnlock/RegionUnlock';

export function addRegionUnlockPanel(
  parent: FolderApi,
  regionUnlock: RegionUnlock,
  playEnding: () => void,
): void {
  const folder = parent.addFolder({ title: 'Region unlock', expanded: false });
  const name = (region: number | null): string =>
    region === null ? 'none' : (REGIONS.names[region] ?? String(region));
  const view = {
    get sequence(): string {
      return regionUnlock.sequence.map(name).join(', ');
    },
    get unlocked(): string {
      return regionUnlock.unlocked.map(name).join(', ');
    },
    get next(): string {
      return name(regionUnlock.next);
    },
    get open(): string {
      return [...regionUnlock.openPairKeys].join(' ') || 'none';
    },
    get complete(): boolean {
      return regionUnlock.isComplete;
    },
  };
  folder.addBinding(view, 'sequence', { readonly: true });
  folder.addBinding(view, 'unlocked', { readonly: true });
  folder.addBinding(view, 'next', { readonly: true });
  folder.addBinding(view, 'open', { label: 'open borders', readonly: true });
  folder.addBinding(view, 'complete', { readonly: true });
  folder.addButton({ title: 'Unlock next' }).on('click', () => {
    regionUnlock.unlockNext();
  });
  folder.addButton({ title: 'Finish' }).on('click', () => {
    regionUnlock.finish();
  });
  folder.addButton({ title: 'Play ending' }).on('click', playEnding);
}
