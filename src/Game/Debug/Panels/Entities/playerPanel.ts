import type { FolderApi } from 'tweakpane';
import type Player from '../../../Entities/Player/Player';

export function addPlayerPanel(parent: FolderApi, player: Player): void {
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

  folder.addButton({ title: 'Reset' }).on('click', () => {
    view.showCollider = false;
    folder.refresh();
  });
}
