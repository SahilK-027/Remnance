import type { FolderApi } from 'tweakpane';
import type BeachCritters from '../../../Entities/BeachCritters/BeachCritters';
import { addMaterialBinding } from '../materialBinding';

export function addBeachCrittersPanel(
  parent: FolderApi,
  critters: BeachCritters,
): void {
  const folder = parent.addFolder({ title: 'Beach critters', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const resets = critters.kinds.map((kind) => {
    const group = folder.addFolder({ title: kind.name, expanded: false });
    const counts = { total: kind.critters.length };
    group.addBinding(counts, 'total', {
      label: 'count',
      readonly: true,
      format,
    });
    group.addBinding(kind, 'shown', { readonly: true, format });
    group.addBinding(kind, 'alive', { readonly: true, format });
    group.addBinding(kind, 'fearRadius', {
      label: 'fear radius',
      readonly: true,
      format: (value: number): string => value.toFixed(1),
    });
    return addMaterialBinding(group, kind.bodies, kind.name);
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    critters.respawnAll();
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    for (const reset of resets) reset();
    folder.refresh();
  });
}
