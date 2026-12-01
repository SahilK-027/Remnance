import type { FolderApi } from 'tweakpane';
import type SpringPads from '../../../Systems/SpringPads/SpringPads';
import { addMaterialBinding } from '../materialBinding';

export function addSpringPadsPanel(
  parent: FolderApi,
  springPads: SpringPads,
): void {
  const folder = parent.addFolder({ title: 'Spring pads', expanded: false });
  const { params } = springPads;

  folder.addBinding(springPads, 'padCount', {
    label: 'pads',
    readonly: true,
    format: (value: number) => value.toFixed(0),
  });
  folder.addBinding(springPads, 'isStanding', {
    label: 'on plate',
    readonly: true,
  });
  folder.addBinding(springPads, 'isReady', { label: 'ready', readonly: true });
  folder.addBinding(params, 'launchHeight', {
    label: 'launch height',
    min: 5,
    max: 60,
    step: 1,
  });
  folder.addBinding(params, 'launchForward', {
    label: 'launch forward',
    min: 0,
    max: 30,
    step: 0.5,
  });
  folder.addBinding(params, 'cooldown', { min: 0, max: 5, step: 0.1 });
  const resetStones = addMaterialBinding(folder, springPads.stones, 'stones');
  const resetPlates = addMaterialBinding(folder, springPads.plates, 'plate');
  const resetCoils = addMaterialBinding(folder, springPads.coils, 'coil');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    springPads.resetParams();
    resetStones();
    resetPlates();
    resetCoils();
    folder.refresh();
  });
}
