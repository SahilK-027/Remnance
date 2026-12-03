import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { FORAGE } from '../../../../Config/forage';
import type { Traveller } from '../../../../Types/debug';
import type Forage from '../../../Entities/Forage/Forage';
import { addMaterialBinding } from '../materialBinding';

const GOLDCAP_STAND_OFF = 3; // m from the Goldcap, facing it

export function addForagePanel(
  parent: FolderApi,
  forage: Forage,
  player: Traveller,
): void {
  const folder = parent.addFolder({ title: 'Forage', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const state = { castShadow: FORAGE.castShadow };

  folder.addBinding(forage, 'spotCount', {
    label: 'spots',
    readonly: true,
    format,
  });
  folder.addBinding(forage, 'drawnCount', {
    label: 'drawn',
    readonly: true,
    format,
  });
  folder.addBinding(forage, 'goneCount', {
    label: 'picked',
    readonly: true,
    format,
  });
  folder
    .addBinding(state, 'castShadow', { label: 'cast shadow' })
    .on('change', ({ value }) => {
      forage.castShadow = value;
    });
  folder.addButton({ title: 'Grow all back' }).on('click', () => {
    forage.growAll();
  });

  const target = new THREE.Vector3();
  folder.addButton({ title: 'Go to nearest Goldcap' }).on('click', () => {
    const goldcap = forage.goldcap;
    let best: readonly number[] | null = null;
    let bestDistance = Infinity;
    for (let land = 0; land < goldcap.landCount; land++) {
      const spot = goldcap.spotOf(land);
      if (!spot) continue;
      const distance = Math.hypot(
        spot[0] - player.position.x,
        spot[2] - player.position.z,
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        best = spot;
      }
    }
    if (!best) return;
    goldcap.growAll();
    player.teleport(
      target.set(
        best[0] ?? 0,
        (best[1] ?? 0) + 1,
        (best[2] ?? 0) + GOLDCAP_STAND_OFF,
      ),
    );
  });

  const resetMaterial = addMaterialBinding(folder, forage.mesh, 'forage');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.castShadow = FORAGE.castShadow;
    forage.castShadow = FORAGE.castShadow;
    resetMaterial();
    folder.refresh();
  });
}
