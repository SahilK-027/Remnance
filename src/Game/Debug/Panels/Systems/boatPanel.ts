import type { FolderApi } from 'tweakpane';
import type { OarPose } from '../../../../Types/boat';
import type Player from '../../../Entities/Player/Player';
import type Boat from '../../../Systems/Boat/Boat';
import { addMaterialBinding } from '../materialBinding';

interface Point {
  x: number;
  y: number;
  z: number;
}

const POSES: readonly (readonly [string, OarPose])[] = [
  ['Rest (empty boat)', 'rest'],
  ['Seated idle', 'seated'],
  ['Paddling', 'paddle'],
];

const COPIES: readonly (readonly [string, OarPose, OarPose])[] = [
  ['Rest → Seated', 'rest', 'seated'],
  ['Rest → Paddling', 'rest', 'paddle'],
  ['Seated → Paddling', 'seated', 'paddle'],
  ['Seated → Rest', 'seated', 'rest'],
];

export function addBoatPanel(
  parent: FolderApi,
  boat: Boat,
  player: Player,
): void {
  const folder = parent.addFolder({ title: 'Boat', expanded: false });
  const { params } = boat;

  folder.addBinding(boat, 'isRiding', { label: 'riding', readonly: true });
  folder.addBinding(boat, 'speed', {
    readonly: true,
    format: (value: number): string => `${value.toFixed(2)} m/s`,
  });
  folder.addBinding(params, 'acceleration', { min: 0.5, max: 15, step: 0.1 });
  folder.addBinding(params, 'maxSpeed', { min: 1, max: 20, step: 0.5 });
  folder.addBinding(params, 'drag', { min: 0, max: 4, step: 0.05 });
  folder.addBinding(params, 'turnRate', { min: 0.2, max: 4, step: 0.05 });

  const seat = folder.addFolder({ title: 'Seat', expanded: false });
  const seatView = {
    get offset(): Point {
      const [x, y, z] = params.sitOffset;
      return { x, y, z };
    },
    set offset(value: Point) {
      params.sitOffset = [value.x, value.y, value.z];
    },
  };
  seat.addBinding(seatView, 'offset', {
    x: { min: -1.5, max: 1.5, step: 0.005 },
    y: { min: -1.5, max: 1.5, step: 0.005 },
    z: { min: -1.5, max: 1.5, step: 0.005 },
  });
  seat.addBinding(params, 'seatYawOffset', {
    label: 'yaw',
    min: -Math.PI,
    max: Math.PI,
    step: 0.01,
  });

  addWake(folder, boat);
  const resetOar = addOar(folder, boat, player);
  const resetBoatMaterial = addMaterialBinding(folder, boat.hull, 'boat');
  const resetOarMaterial = addMaterialBinding(folder, boat.oar.pivot, 'oar');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    boat.resetParams();
    boat.wake.resetParams();
    resetOar();
    resetBoatMaterial();
    resetOarMaterial();
    folder.refresh();
  });
}

function addWake(parent: FolderApi, boat: Boat): void {
  const folder = parent.addFolder({ title: 'Wake', expanded: false });
  const { wake } = boat;
  const { params } = wake;
  const apply = (): void => {
    wake.applyParams();
  };

  folder
    .addBinding(params, 'opacity', { min: 0, max: 1, step: 0.05 })
    .on('change', apply);
  folder
    .addBinding(params, 'foamScale', { min: 0.4, max: 4, step: 0.05 })
    .on('change', apply);
  folder.addBinding(params, 'foamColor').on('change', apply);
  folder.addBinding(params, 'yOffset', { min: 0.05, max: 0.5, step: 0.01 });
  folder.addBinding(params, 'fadeTime', { min: 0.1, max: 15, step: 0.05 });
  folder.addBinding(params, 'spreadSpeed', { min: 0, max: 1.5, step: 0.05 });
  folder
    .addBinding(params, 'diffusion', { min: 0, max: 1, step: 0.02 })
    .on('change', apply);
  folder
    .addBinding(params, 'stampRadius', { min: 0.2, max: 3, step: 0.05 })
    .on('change', apply);
}

function addOar(parent: FolderApi, boat: Boat, player: Player): () => void {
  const folder = parent.addFolder({ title: 'Oar', expanded: false });
  const { oar } = boat;
  const view = { pose: 'auto' as OarPose | 'auto', phase: 0 };

  folder
    .addButton({ title: 'Derive in-hand from rest (overwrites)' })
    .on('click', () => {
      oar.deriveInHandFromRest();
      folder.refresh();
    });
  folder
    .addBinding(view, 'pose', {
      options: {
        'Auto (follow state)': 'auto',
        'Rest (empty boat)': 'rest',
        'Seated idle': 'seated',
        Paddling: 'paddle',
      },
    })
    .on('change', ({ value }) => {
      boat.setOarPoseLock(value === 'auto' ? null : value);
    });
  folder.addBinding(player, 'isAnimationFrozen', {
    label: 'freeze animation',
  });
  folder
    .addBinding(view, 'phase', {
      label: 'stroke phase',
      min: 0,
      max: 1,
      step: 0.001,
    })
    .on('change', ({ value }) => {
      player.scrubAnimation(value);
    });
  folder.addBinding(oar.params, 'blend', {
    label: 'pose blend s',
    min: 0,
    max: 1,
    step: 0.01,
  });

  for (const [title, pose] of POSES) {
    const poseFolder = folder.addFolder({ title, expanded: false });
    const poseView = {
      get position(): Point {
        const [x, y, z] = oar.params[pose].position;
        return { x, y, z };
      },
      set position(value: Point) {
        oar.params[pose].position = [value.x, value.y, value.z];
        oar.applyPose();
      },
      get rotation(): Point {
        const [x, y, z] = oar.params[pose].rotation;
        return { x, y, z };
      },
      set rotation(value: Point) {
        oar.params[pose].rotation = [value.x, value.y, value.z];
        oar.applyPose();
      },
      get scale(): number {
        return oar.params[pose].scale;
      },
      set scale(value: number) {
        oar.params[pose].scale = value;
        oar.applyPose();
      },
    };
    poseFolder.addBinding(poseView, 'position', {
      x: { min: -1.5, max: 1.5, step: 0.005 },
      y: { min: -1.5, max: 1.5, step: 0.005 },
      z: { min: -1.5, max: 1.5, step: 0.005 },
    });
    poseFolder.addBinding(poseView, 'rotation', {
      x: { min: -Math.PI, max: Math.PI, step: 0.01 },
      y: { min: -Math.PI, max: Math.PI, step: 0.01 },
      z: { min: -Math.PI, max: Math.PI, step: 0.01 },
    });
    poseFolder.addBinding(poseView, 'scale', {
      label: 'scale (world)',
      min: 0.05,
      max: 3,
      step: 0.01,
    });
  }

  const copy = folder.addFolder({ title: 'Copy pose', expanded: false });
  for (const [title, from, to] of COPIES) {
    copy.addButton({ title }).on('click', () => {
      oar.copyPose(from, to);
      folder.refresh();
    });
  }

  return () => {
    view.pose = 'auto';
    view.phase = 0;
    boat.setOarPoseLock(null);
    player.isAnimationFrozen = false;
    oar.resetParams();
  };
}
