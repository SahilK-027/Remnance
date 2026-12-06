import type { FolderApi } from 'tweakpane';
import PathTrial from '../../../World/Shrines/RememberedPath/PathTrial';
import type ShrineHall from '../../../World/Shrines/ShrineHall';
import WindTrial from '../../../World/Shrines/WindTrial/WindTrial';

function pathOf(hall: ShrineHall | null): PathTrial | null {
  const trial = hall?.trial;
  return trial instanceof PathTrial ? trial : null;
}

function windOf(hall: ShrineHall | null): WindTrial | null {
  const trial = hall?.trial;
  return trial instanceof WindTrial ? trial : null;
}

export function addShrineTrialPanel(
  parent: FolderApi,
  hall: () => ShrineHall | null,
): void {
  const folder = parent.addFolder({ title: 'Shrine Trial', expanded: false });
  folder
    .addButton({ title: 'Show path' })
    .on('click', () => pathOf(hall())?.recall());
  folder
    .addButton({ title: 'Solve' })
    .on('click', () => hall()?.trial?.solve());
  folder
    .addButton({ title: 'New path' })
    .on('click', () => pathOf(hall())?.regenerate());
  folder
    .addButton({ title: 'New wind' })
    .on('click', () => windOf(hall())?.start());
  folder
    .addButton({ title: 'Raise shield + bridge' })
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
