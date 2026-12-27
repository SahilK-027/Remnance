import type { FolderApi } from 'tweakpane';
import type Glider from '../../../Systems/Glider/Glider';
import { addMaterialBinding } from '../materialBinding';

interface Point {
  x: number;
  y: number;
  z: number;
}

export function addGliderPanel(parent: FolderApi, glider: Glider): void {
  const folder = parent.addFolder({ title: 'Glider', expanded: false });
  const { params } = glider;

  folder.addBinding(glider, 'isGliding', { label: 'gliding', readonly: true });
  folder.addBinding(glider, 'canDeploy', { label: 'can open', readonly: true });
  folder.addBinding(glider, 'cooldownShare', {
    label: 'repack',
    readonly: true,
    min: 0,
    max: 1,
  });
  folder.addBinding(params, 'forwardSpeed', { min: 3, max: 20, step: 0.5 });
  folder.addBinding(params, 'sinkRate', { min: 0.3, max: 5, step: 0.1 });
  folder.addBinding(params, 'turnRate', { min: 0.3, max: 4, step: 0.05 });
  folder.addBinding(params, 'bankAngle', { min: 0, max: 1.2, step: 0.05 });
  folder.addBinding(params, 'launchUpVelocity', {
    label: 'launch hop',
    min: 2,
    max: 12,
    step: 0.5,
  });

  addCloth(folder, glider);
  const resetTrail = addTrail(folder, glider);
  addAttach(folder, glider);
  const resetMaterial = addMaterialBinding(folder, glider.rig, 'canopy');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    glider.resetParams();
    glider.cloth.resetParams();
    resetTrail();
    resetMaterial();
    folder.refresh();
  });
}

function addCloth(parent: FolderApi, glider: Glider): void {
  const folder = parent.addFolder({ title: 'Cloth', expanded: false });
  const { params } = glider.cloth;
  folder.addBinding(params, 'billow', { min: 0, max: 0.12, step: 0.005 });
  folder.addBinding(params, 'flutter', { min: 0, max: 0.08, step: 0.002 });
  folder.addBinding(params, 'rate', { min: 0, max: 40, step: 0.5 });
}

function addTrail(parent: FolderApi, glider: Glider): () => void {
  const folder = parent.addFolder({ title: 'Trail', expanded: false });
  const { trail } = glider;
  const { params } = trail;
  const tipView = {
    get trim(): Point {
      const [x, y, z] = params.tipTrim;
      return { x, y, z };
    },
    set trim(value: Point) {
      params.tipTrim = [value.x, value.y, value.z];
    },
  };

  folder.addBinding(tipView, 'trim', {
    label: 'tip trim',
    x: { min: -1, max: 1, step: 0.01 },
    y: { min: -1, max: 1, step: 0.01 },
    z: { min: -1, max: 1, step: 0.01 },
  });
  folder.addBinding(params, 'width', { min: 0.02, max: 0.6, step: 0.005 });
  folder.addBinding(params, 'drift', { min: 0, max: 0.6, step: 0.01 });
  folder.addBinding(params, 'lifetime', { min: 0.2, max: 3, step: 0.05 });
  folder.addBinding(params, 'speedFadeLow', {
    label: 'fade low',
    min: 0,
    max: 15,
    step: 0.5,
  });
  folder.addBinding(params, 'speedFadeHigh', {
    label: 'fade high',
    min: 1,
    max: 20,
    step: 0.5,
  });
  folder
    .addBinding(params, 'opacity', { min: 0, max: 1, step: 0.05 })
    .on('change', () => {
      trail.applyParams();
    });

  return () => {
    trail.resetParams();
  };
}

function addAttach(parent: FolderApi, glider: Glider): void {
  const folder = parent.addFolder({ title: 'Attach', expanded: false });
  const { params } = glider;
  const view = {
    get position(): Point {
      const [x, y, z] = params.attachPosition;
      return { x, y, z };
    },
    set position(value: Point) {
      params.attachPosition = [value.x, value.y, value.z];
    },
  };

  folder.addBinding(view, 'position', {
    x: { min: -3, max: 4, step: 0.01 },
    y: { min: -3, max: 4, step: 0.01 },
    z: { min: -3, max: 4, step: 0.01 },
  });
  folder.addBinding(params, 'attachScale', {
    label: 'scale',
    min: 0.1,
    max: 3,
    step: 0.01,
  });
}
