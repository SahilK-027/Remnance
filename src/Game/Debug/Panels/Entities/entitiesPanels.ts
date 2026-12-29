import type { FolderApi } from 'tweakpane';
import type { PlayerDebugTargets, Traveller } from '../../../../Types/debug';
import { addBatsPanel } from './batsPanel';
import { addBeachCrittersPanel } from './beachCrittersPanel';
import { addBeesPanel } from './beesPanel';
import { addBloodPanel } from './bloodPanel';
import { addBonkiesPanel } from './bonkiesPanel';
import { addDeerPanel } from './deerPanel';
import { addDucksPanel } from './ducksPanel';
import { addEaglesPanel } from './eaglesPanel';
import { addForagePanel } from './foragePanel';
import { addHeronsPanel } from './heronsPanel';
import { addKiroPanel } from './kiroPanel';
import { addKoiPanel } from './koiPanel';
import { addMaviPanel } from './maviPanel';
import { addPlayerPanel } from './playerPanel';
import { addRabbitsPanel } from './rabbitsPanel';
import { addRevaPanel } from './revaPanel';
import { addShioPanel } from './shioPanel';
import { addTorchPanel } from './torchPanel';
import { addWolvesPanel } from './wolvesPanel';
import { addYutaPanel } from './yutaPanel';

export function addEntitiesPanels(
  pane: FolderApi,
  {
    player,
    bees,
    koi,
    herons,
    ducks,
    forage,
    rabbits,
    deer,
    wolves,
    bonkies,
    kiro,
    beachCritters,
    bats,
    mavi,
    eagles,
    reva,
    shio,
    blood,
    inventory,
    handTorch,
    torchSwitch,
    yutaCamp,
    testYuta,
  }: PlayerDebugTargets,
): void {
  const folder = pane.addFolder({ title: 'Entities', expanded: false });
  const traveller: Traveller = {
    position: player.position,
    teleport: (feet, yaw) => {
      player.teleport(feet, yaw);
      kiro.warpNextFrame();
    },
  };

  addPlayerPanel(folder, player, inventory);
  addTorchPanel(folder, handTorch, torchSwitch);
  addBeesPanel(folder, bees);
  addKoiPanel(folder, koi, traveller);
  if (herons) addHeronsPanel(folder, herons, traveller);
  if (ducks) addDucksPanel(folder, ducks, traveller);
  addForagePanel(folder, forage, traveller);
  addRabbitsPanel(folder, rabbits, traveller);
  addDeerPanel(folder, deer, traveller);
  addWolvesPanel(folder, wolves, traveller);
  if (bonkies) addBonkiesPanel(folder, bonkies, traveller);
  addKiroPanel(folder, kiro);
  addYutaPanel(folder, yutaCamp, traveller, testYuta);
  addBeachCrittersPanel(folder, beachCritters, traveller);
  addBatsPanel(folder, bats, traveller);
  addMaviPanel(folder, mavi);
  addEaglesPanel(folder, eagles);
  addRevaPanel(folder, reva);
  addShioPanel(folder, shio);
  addBloodPanel(folder, blood, player);
}
