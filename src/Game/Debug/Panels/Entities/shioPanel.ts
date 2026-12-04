import type { FolderApi } from 'tweakpane';
import type Shio from '../../../Entities/Pets/Shio/Shio';
import { addMaterialBinding } from '../materialBinding';

export function addShioPanel(parent: FolderApi, shio: Shio): void {
  const folder = parent.addFolder({ title: 'Shio', expanded: false });
  const metres = (value: number): string => value.toFixed(1);
  const view = {
    get out(): boolean {
      return shio.isOut;
    },
    get state(): string {
      return shio.state;
    },
    get nav(): string {
      return shio.navState;
    },
    get speed(): number {
      return shio.speed;
    },
    get water(): boolean {
      return shio.isInWater;
    },
    get distance(): number {
      return shio.distanceToInyo;
    },
    get target(): boolean {
      return shio.hasHuntTarget;
    },
  };
  folder.addBinding(view, 'out', { readonly: true });
  folder.addBinding(view, 'state', { readonly: true });
  folder.addBinding(view, 'nav', { readonly: true });
  folder.addBinding(view, 'speed', {
    label: 'speed m/s',
    readonly: true,
    format: metres,
  });
  folder.addBinding(view, 'water', { label: 'in water', readonly: true });
  folder.addBinding(view, 'distance', {
    label: 'to Inyo m',
    readonly: true,
    format: metres,
  });
  folder.addBinding(view, 'target', { label: 'koi in reach', readonly: true });

  folder.addButton({ title: 'Hunt nearest koi' }).on('click', () => {
    shio.huntNearest();
  });
  folder.addButton({ title: 'End hunt' }).on('click', () => {
    shio.endHunt();
  });
  folder.addButton({ title: 'Place beside Inyo' }).on('click', () => {
    shio.placeBeside();
  });

  const resetMaterial = addMaterialBinding(folder, shio.root, 'shio');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
