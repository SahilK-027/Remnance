import type { FolderApi } from 'tweakpane';
import type Mavi from '../../../Entities/Pets/Mavi';
import { addMaterialBinding } from '../materialBinding';
import { addTorchPanel } from './torchPanel';

export function addMaviPanel(parent: FolderApi, mavi: Mavi): void {
  const folder = parent.addFolder({ title: 'Mavi', expanded: false });
  const view = {
    get state(): string {
      return mavi.state;
    },
    get playerSpeed(): number {
      return mavi.flight.playerSpeed;
    },
    get distance(): number {
      return mavi.flight.distanceToPlayer;
    },
    get nextLook(): number {
      return mavi.secondsToLook;
    },
    get find(): string {
      const find = mavi.find;
      return find
        ? `${find.food} ${find.x.toFixed(0)}, ${find.z.toFixed(0)}`
        : '-';
    },
  };
  const format = (value: number): string => value.toFixed(1);
  folder.addBinding(view, 'state', { readonly: true });
  folder.addBinding(view, 'playerSpeed', {
    label: 'Inyo m/s',
    readonly: true,
    format,
  });
  folder.addBinding(view, 'distance', {
    label: 'to Inyo m',
    readonly: true,
    format,
  });
  folder.addBinding(view, 'nextLook', {
    label: 'next look s',
    readonly: true,
    format,
  });
  folder.addBinding(view, 'find', { readonly: true });

  folder.addButton({ title: 'Look for food now' }).on('click', () => {
    mavi.lookForFood();
  });
  folder.addButton({ title: 'Place beside Inyo' }).on('click', () => {
    mavi.flight.placeBeside();
  });

  addTorchPanel(folder, mavi.torch);

  const resetMaterial = addMaterialBinding(folder, mavi.root, 'mavi');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
