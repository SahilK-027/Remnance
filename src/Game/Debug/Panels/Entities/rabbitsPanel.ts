import type { FolderApi } from 'tweakpane';
import type Rabbits from '../../../Entities/Rabbits/Rabbits';
import { addMaterialBinding } from '../materialBinding';

export function addRabbitsPanel(parent: FolderApi, rabbits: Rabbits): void {
  const folder = parent.addFolder({ title: 'Rabbits', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const stats = [
    ['rabbitCount', 'rabbits'],
    ['groupCount', 'groups'],
    ['activeGroups', 'active groups'],
    ['shownRabbits', 'shown'],
    ['aliveRabbits', 'alive'],
  ] as const;
  for (const [key, label] of stats) {
    folder.addBinding(rabbits, key, { label, readonly: true, format });
  }
  folder.addBinding(rabbits, 'fearRadius', {
    label: 'fear radius',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });

  folder.addButton({ title: 'Respawn all' }).on('click', () => {
    rabbits.respawnAll();
  });

  const resetMaterial = addMaterialBinding(folder, rabbits.bodies, 'rabbits');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
