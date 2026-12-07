import * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { ARCHERY } from '../../../../Config/archery';
import type { ArrowKind } from '../../../../Types/archery';
import type Archery from '../../../Systems/Archery/Archery';
import type Loadout from '../../../Systems/Loadout/Loadout';
import { addMaterialBinding } from '../materialBinding';

const NUDGE_AXES = [
  ['X', new THREE.Vector3(1, 0, 0)],
  ['Y', new THREE.Vector3(0, 1, 0)],
  ['Z', new THREE.Vector3(0, 0, 1)],
] as const;

export function addArcheryPanel(
  parent: FolderApi,
  archery: Archery,
  loadout: Loadout,
): void {
  const folder = parent.addFolder({ title: 'Archery', expanded: false });
  const view = {
    showAxes: false,
    showRange: false,
    nudgeDegrees: 15,
    bendMaxDegrees: 0,
    pitchOffsetDegrees: 0,
  };
  const syncDegrees = (): void => {
    view.bendMaxDegrees = THREE.MathUtils.radToDeg(
      archery.params.aimBendMaxAngle,
    );
    view.pitchOffsetDegrees = THREE.MathUtils.radToDeg(
      archery.params.aimPitchOffset,
    );
  };
  syncDegrees();

  addState(folder, archery, loadout);
  folder.addButton({ title: 'Toggle hold pose' }).on('click', () => {
    archery.setPoseLock(!archery.isPoseLocked);
  });
  folder
    .addBinding(view, 'showAxes', { label: 'axes' })
    .on('change', ({ value }) => {
      archery.showAxes(value);
    });
  folder
    .addBinding(view, 'showRange', { label: 'range ring' })
    .on('change', ({ value }) => {
      archery.showRangeRing(value);
    });

  const flight = folder.addFolder({ title: 'Flight', expanded: false });
  flight.addBinding(archery.params, 'launchSpeed', {
    min: 5,
    max: 100,
    step: 1,
  });
  flight.addBinding(archery.params, 'gravity', { min: 0, max: 60, step: 1 });

  const aim = folder.addFolder({ title: 'Aim', expanded: false });
  aim.addBinding(archery.params, 'aimMoveSpeedMultiplier', {
    label: 'move speed',
    min: 0,
    max: 1,
    step: 0.05,
  });
  aim.addBinding(archery.params, 'aimYawOffset', {
    label: 'yaw offset',
    min: -Math.PI / 2,
    max: Math.PI / 2,
    step: 0.01,
  });
  aim.addBinding(archery.params, 'aimBendStrength', {
    label: 'bend strength',
    min: 0,
    max: 2,
    step: 0.05,
  });
  aim
    .addBinding(view, 'bendMaxDegrees', {
      label: 'bend max °',
      min: 0,
      max: 90,
      step: 1,
    })
    .on('change', ({ value }) => {
      archery.params.aimBendMaxAngle = THREE.MathUtils.degToRad(value);
    });
  aim
    .addBinding(view, 'pitchOffsetDegrees', {
      label: 'pitch offset °',
      min: -45,
      max: 45,
      step: 1,
    })
    .on('change', ({ value }) => {
      archery.params.aimPitchOffset = THREE.MathUtils.degToRad(value);
    });

  const props = folder.addFolder({ title: 'Props', expanded: false });
  props.addBinding(view, 'nudgeDegrees', {
    label: 'nudge °',
    min: 1,
    max: 90,
    step: 1,
  });
  for (const [name, object] of Object.entries(archery.propTransforms())) {
    addProp(props, name, object, view);
  }
  const materialResets = Object.entries(archery.propTransforms()).map(
    ([name, object]) => addMaterialBinding(props, object, `${name} material`),
  );
  props.addButton({ title: 'Log transforms' }).on('click', () => {
    console.info(archery.transformsLog());
  });

  folder.addButton({ title: 'Clear arrows' }).on('click', () => {
    archery.clearArrows();
  });
  folder.addButton({ title: 'Reset' }).on('click', () => {
    archery.reset();
    for (const resetMaterial of materialResets) resetMaterial();
    view.showAxes = false;
    view.showRange = false;
    view.nudgeDegrees = 15;
    syncDegrees();
    folder.refresh();
  });
}

function addState(folder: FolderApi, archery: Archery, loadout: Loadout): void {
  folder.addBinding(archery, 'isActive', { label: 'bow out', readonly: true });
  folder.addBinding(archery, 'isAiming', { label: 'aiming', readonly: true });
  folder.addBinding(archery, 'isAimReady', { label: 'ready', readonly: true });
  folder.addBinding(archery, 'isPoseLocked', {
    label: 'pose held',
    readonly: true,
  });
  const kindView = {
    get kind(): ArrowKind {
      return archery.kind;
    },
    set kind(kind: ArrowKind) {
      loadout.earnArrow(kind);
      archery.setKind(kind);
    },
  };
  folder.addBinding(kindView, 'kind', {
    options: Object.fromEntries(ARCHERY.kinds.map((kind) => [kind, kind])),
  });
  folder.addBinding(archery, 'flyingCount', {
    label: 'flying',
    readonly: true,
    format: (value: number): string => value.toFixed(0),
  });
  folder.addBinding(archery, 'stuckCount', {
    label: 'stuck',
    readonly: true,
    format: (value: number): string => value.toFixed(0),
  });
  folder.addBinding(archery, 'range', {
    readonly: true,
    format: (value: number): string => `${value.toFixed(1)} m`,
  });
}

function addProp(
  parent: FolderApi,
  name: string,
  object: THREE.Object3D,
  view: { nudgeDegrees: number },
): void {
  const folder = parent.addFolder({ title: name, expanded: false });
  const scale = { value: object.scale.x };
  folder.addBinding(object, 'position', {
    x: { min: -1, max: 1, step: 0.001 },
    y: { min: -1, max: 1, step: 0.001 },
    z: { min: -1, max: 1, step: 0.001 },
  });
  folder.addBinding(object, 'rotation', {
    x: { min: -Math.PI, max: Math.PI, step: 0.01 },
    y: { min: -Math.PI, max: Math.PI, step: 0.01 },
    z: { min: -Math.PI, max: Math.PI, step: 0.01 },
  });
  folder
    .addBinding(scale, 'value', {
      label: 'scale',
      min: 0.05,
      max: 5,
      step: 0.01,
    })
    .on('change', ({ value }) => {
      object.scale.setScalar(value);
    });

  const turn = new THREE.Quaternion();
  for (const [axisName, axis] of NUDGE_AXES) {
    for (const sign of [1, -1]) {
      folder
        .addButton({ title: `rotate ${axisName} ${sign > 0 ? '+' : '−'}` })
        .on('click', () => {
          turn.setFromAxisAngle(
            axis,
            THREE.MathUtils.degToRad(view.nudgeDegrees) * sign,
          );
          object.quaternion.premultiply(turn);
          scale.value = object.scale.x;
          folder.refresh();
        });
    }
  }
}
