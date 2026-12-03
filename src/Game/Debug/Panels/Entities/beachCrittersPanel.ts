import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type { Traveller } from '../../../../Types/debug';
import type BeachCritters from '../../../Entities/BeachCritters/BeachCritters';
import { addMaterialBinding } from '../materialBinding';

const GO_TO_DISTANCE = 8; // m from the critter, inside its view but outside its fear distance at rest

export function addBeachCrittersPanel(
  parent: FolderApi,
  critters: BeachCritters,
  player: Traveller,
): void {
  const spot = new THREE.Vector3();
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
    group.addButton({ title: `Go to nearest ${kind.name}` }).on('click', () => {
      if (kind.standOffNearest(player.position, GO_TO_DISTANCE, spot)) {
        player.teleport(spot);
      }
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
