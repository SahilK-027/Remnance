import type { FolderApi } from 'tweakpane';
import type ShrineHall from '../../../World/Shrines/ShrineHall';

export function addShrineTrialPanel(
  parent: FolderApi,
  hall: () => ShrineHall | null,
): void {
  const folder = parent.addFolder({ title: 'Shrine Trial', expanded: false });
  folder
    .addButton({ title: 'Show path' })
    .on('click', () => hall()?.trial.recall());
  folder.addButton({ title: 'Solve' }).on('click', () => hall()?.trial.solve());
  folder
    .addButton({ title: 'New path' })
    .on('click', () => hall()?.trial.regenerate());
  folder
    .addButton({ title: 'Raise shield' })
    .on('click', () => hall()?.raiseShield());
  folder.addButton({ title: 'Woken look' }).on('click', () => hall()?.wake());
  folder.addButton({ title: 'Toggle prop + tile shadows' }).on('click', () => {
    const open = hall();
    if (open) open.castsPropShadows = !open.castsPropShadows;
  });
  folder.addButton({ title: 'Toggle hall shadow map' }).on('click', () => {
    const open = hall();
    if (open) open.castsShadows = !open.castsShadows;
  });
}
