import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { CHESTS } from '../../../../Config/chests';
import { LESSONS } from '../../../../Config/lessons';
import { STICK } from '../../../../Config/stick';
import type { RewardId } from '../../../../Types/chests';
import type { LessonId } from '../../../../Types/lessons';
import type { GearId } from '../../../../Types/loadout';
import type Player from '../../../Entities/Player/Player';
import type Lessons from '../../../Systems/Lessons/Lessons';
import type Loadout from '../../../Systems/Loadout/Loadout';
import type ShrineKeys from '../../../Systems/ShrineKeys/ShrineKeys';
import type TravelTracker from '../../../Systems/Travel/TravelTracker';
import type Chests from '../../../World/Chests/Chests';
import { addMaterialBinding } from '../materialBinding';

interface DiscoveryTargets {
  readonly player: Player;
  readonly loadout: Loadout;
  readonly chests: Chests;
  readonly lessons: Lessons;
  readonly showCard: (id: RewardId) => void;
  readonly travel: TravelTracker;
  readonly shrineKeys: ShrineKeys;
}

const GO_TO_OFFSET = 2.4;
const KEY_OFFSET = 4;
const PAD_OFFSET = 3;

export function addDiscoveryPanel(
  parent: FolderApi,
  targets: DiscoveryTargets,
): void {
  const folder = parent.addFolder({ title: 'Discovery', expanded: false });
  addLessonsFolder(folder, targets.lessons);
  addChestsFolder(folder, targets);
  addKeysFolder(folder, targets);
  addGearFolder(folder, targets.loadout);
  addTravelFolder(folder, targets.travel);
}

function addLessonsFolder(parent: FolderApi, lessons: Lessons): void {
  const folder = parent.addFolder({ title: 'Lessons', expanded: false });
  const view = {
    get showing(): string {
      return lessons.activeId ?? '-';
    },
    get seen(): string {
      return lessons.saveState.seen.join(', ') || '-';
    },
  };
  folder.addBinding(lessons, 'isEnabled', { label: 'enabled' });
  folder.addBinding(view, 'showing', { readonly: true });
  folder.addBinding(view, 'seen', { readonly: true });
  for (const id of Object.keys(LESSONS.lessons) as LessonId[]) {
    folder.addButton({ title: `Show ${id}` }).on('click', () => {
      lessons.show(id);
    });
  }
  folder.addButton({ title: 'Skip' }).on('click', () => {
    lessons.skip();
  });
  folder.addButton({ title: 'Reset seen' }).on('click', () => {
    lessons.reset();
  });
}

function addChestsFolder(
  parent: FolderApi,
  { player, chests, showCard }: DiscoveryTargets,
): void {
  const folder = parent.addFolder({ title: 'Chests', expanded: false });
  const spot = new THREE.Vector3();
  const view = {
    get opened(): string {
      return chests.saveState.opened.join(', ') || '-';
    },
  };
  folder.addBinding(view, 'opened', { readonly: true });
  for (const chest of chests.spots) {
    const row = folder.addFolder({ title: chest.id, expanded: false });
    row.addButton({ title: 'Go to' }).on('click', () => {
      if (!chests.spotPosition(chest.id, spot)) return;
      spot.x += Math.sin(chest.yaw) * GO_TO_OFFSET;
      spot.z += Math.cos(chest.yaw) * GO_TO_OFFSET;
      spot.y += 1;
      player.teleport(spot, chest.yaw + Math.PI);
    });
    row.addButton({ title: 'Open now' }).on('click', () => {
      chests.openById(chest.id);
    });
    row.addButton({ title: 'Preview card' }).on('click', () => {
      showCard(chest.reward);
    });
  }
  folder.addButton({ title: 'Close all' }).on('click', () => {
    chests.reset();
  });
  addMaterialBinding(folder, chests.group);
  folder.addBinding(CHESTS, 'reach', {
    readonly: true,
    label: 'reach m',
  });
}

function addKeysFolder(
  parent: FolderApi,
  { player, shrineKeys }: DiscoveryTargets,
): void {
  const folder = parent.addFolder({ title: 'Shrine keys', expanded: false });
  const spot = new THREE.Vector3();
  for (const key of shrineKeys.keys) {
    const { pad } = key;
    folder.addButton({ title: `Go to ${key.name}` }).on('click', () => {
      if (pad) {
        const [x, y, z] = pad;
        const away = Math.atan2(x - key.x, z - key.z);
        spot.set(
          x + Math.sin(away) * PAD_OFFSET,
          y + 1,
          z + Math.cos(away) * PAD_OFFSET,
        );
        player.teleport(spot, away + Math.PI);
        return;
      }
      spot.set(key.x + KEY_OFFSET, key.y + 1, key.z);
      player.teleport(spot, -Math.PI / 2);
    });
  }
}

function addGearFolder(parent: FolderApi, loadout: Loadout): void {
  const folder = parent.addFolder({ title: 'Gear', expanded: false });
  const gear: GearId[] = ['bow', 'glider', 'sword', 'bone'];
  const state = Object.fromEntries(
    gear.map((id) => [id, loadout.gear.has(id)]),
  ) as Record<GearId, boolean>;
  for (const id of gear) {
    folder.addBinding(state, id).on('change', ({ value }) => {
      if (value) loadout.earnGear(id);
      else loadout.loseGear(id);
    });
  }
  const { spots } = STICK.ground;
  const found = { sticks: loadout.sticks.size };
  folder
    .addBinding(found, 'sticks', { min: 0, max: spots.length, step: 1 })
    .on('change', ({ value }) => {
      loadout.loseSticks();
      for (const { id } of spots.slice(0, value)) loadout.earnStick(id);
    });
}

const TRAVEL_STEPS: readonly number[] = [100, 1000];

function addTravelFolder(parent: FolderApi, travel: TravelTracker): void {
  const folder = parent.addFolder({ title: 'Travel', expanded: false });
  const view = {
    get total(): number {
      return Math.round(travel.saveState.total);
    },
    get onFoot(): number {
      return Math.round(travel.saveState.onFoot);
    },
    get swum(): number {
      return Math.round(travel.saveState.swum);
    },
  };
  folder.addBinding(view, 'total', { readonly: true, label: 'total m' });
  folder.addBinding(view, 'onFoot', { readonly: true, label: 'on foot m' });
  folder.addBinding(view, 'swum', { readonly: true, label: 'swum m' });
  for (const metres of TRAVEL_STEPS) {
    folder
      .addButton({ title: `+${String(metres)} m walked` })
      .on('click', () => {
        travel.add(metres, {
          isSwimming: false,
          isInBoat: false,
          isRiding: false,
          isGliding: false,
        });
      });
    folder.addButton({ title: `+${String(metres)} m swum` }).on('click', () => {
      travel.add(metres, {
        isSwimming: true,
        isInBoat: false,
        isRiding: false,
        isGliding: false,
      });
    });
  }
}
