import type { FolderApi } from 'tweakpane';
import { ROCKS } from '../../../../Config/rocks';
import type World from '../../../World/World';

export function addRocksPanel(parent: FolderApi, world: World): void {
  const folder = parent.addFolder({ title: 'Rocks', expanded: false });
  const state = {
    activeRadius: ROCKS.scatter.activeRadius as number,
    showColliders: false,
  };
  const counts = {
    get total(): number {
      return world.rocks?.totalCount ?? 0;
    },
    get active(): number {
      return world.rocks?.activeCount ?? 0;
    },
  };
  const format = (value: number): string => value.toFixed(0);

  folder
    .addBinding(state, 'activeRadius', { min: 30, max: 200, step: 5 })
    .on('change', ({ value }) => {
      world.rocks?.setActiveRadius(value);
    });
  folder.addBinding(state, 'showColliders').on('change', ({ value }) => {
    world.rocks?.showColliders(value);
  });
  folder.addBinding(counts, 'total', { readonly: true, format });
  folder.addBinding(counts, 'active', { readonly: true, format });
}
