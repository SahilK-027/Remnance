import type { FolderApi } from 'tweakpane';
import { BUFFS } from '../../../../Config/buffs';
import { FOOD } from '../../../../Config/inventory';
import type { BuffId } from '../../../../Types/buffs';
import type Player from '../../../Entities/Player/Player';
import type Inventory from '../../../Systems/Inventory/Inventory';

export function addPlayerPanel(
  parent: FolderApi,
  player: Player,
  inventory: Inventory,
): void {
  const folder = parent.addFolder({ title: 'Player', expanded: false });
  const view = { showCollider: false };
  const format = (value: number): string => value.toFixed(2);

  folder.addBinding(view, 'showCollider').on('change', ({ value }) => {
    player.showCollider(value);
  });
  folder.addBinding(player, 'hearts', { readonly: true, format });
  folder.addBinding(player, 'staminaFraction', { readonly: true, format });
  for (const axis of ['x', 'y', 'z'] as const) {
    folder.addBinding(player.position, axis, { readonly: true, format });
  }

  const buffs = folder.addFolder({ title: 'Buffs', expanded: false });
  const timers = {
    get active(): string {
      const lines = [...player.buffs.active].map(
        ([id, left]) => `${BUFFS.list[id].name}: ${left.toFixed(0)} s`,
      );
      return lines.join('\n') || 'none';
    },
  };
  buffs.addBinding(timers, 'active', {
    readonly: true,
    multiline: true,
    rows: 6,
    interval: 250,
  });
  for (const id of Object.keys(BUFFS.list) as BuffId[]) {
    const buff = BUFFS.list[id];
    buffs.addButton({ title: `Grant ${buff.name}` }).on('click', () => {
      player.buffs.add({ [id]: BUFFS.cookedTime }, 'Debug');
    });
  }
  folder.addButton({ title: 'Give all food ×5' }).on('click', () => {
    for (const { id } of FOOD) {
      for (let i = 0; i < 5; i++) inventory.add(id);
    }
  });
  buffs.addButton({ title: 'Clear buffs' }).on('click', () => {
    player.buffs.clear();
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    view.showCollider = false;
    folder.refresh();
  });
}
