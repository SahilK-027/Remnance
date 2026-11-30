import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type Shallows from '../../../World/Shallows/Shallows';
import { addMaterialBinding } from '../materialBinding';

export function addShallowsPanel(parent: FolderApi, shallows: Shallows): void {
  const folder = parent.addFolder({ title: 'Shallows', expanded: false });
  const format = (value: number): string => value.toFixed(0);
  const visible = { stones: true, weeds: true, showColliders: false };
  folder.addBinding(visible, 'stones').on('change', ({ value }) => {
    shallows.stones.visible = value;
  });
  folder.addBinding(visible, 'weeds').on('change', ({ value }) => {
    shallows.weeds.visible = value;
  });
  folder.addBinding(visible, 'showColliders').on('change', ({ value }) => {
    shallows.showColliders(value);
  });
  folder.addBinding(shallows, 'colliderCount', { readonly: true, format });
  folder.addBinding(shallows, 'stoneCount', { readonly: true, format });
  folder.addBinding(shallows, 'weedCount', { readonly: true, format });
  folder.addBinding(shallows, 'drawnStoneCount', { readonly: true, format });
  folder.addBinding(shallows, 'drawnWeedCount', { readonly: true, format });
  folder.addBinding(shallows.fade.value, 'x', {
    label: 'fadeStart',
    min: 5,
    max: 46,
    step: 1,
  });
  folder.addBinding(shallows.fade.value, 'y', {
    label: 'fadeEnd',
    min: 6,
    max: 46,
    step: 1,
  });

  const weeds = folder.addFolder({ title: 'Weeds', expanded: false });
  const uniforms = shallows.weedUniforms;
  const color = { color: { type: 'float' } } as const;
  const sway = uniforms.uWeedSway?.value as THREE.Vector2;
  weeds.addBinding(sway, 'x', {
    label: 'swayAmount',
    min: 0,
    max: 0.3,
    step: 0.005,
  });
  weeds.addBinding(sway, 'y', {
    label: 'swaySpeed',
    min: 0,
    max: 5,
    step: 0.05,
  });
  if (uniforms.uWeedGradient) {
    weeds.addBinding(uniforms.uWeedGradient, 'value', {
      label: 'gradientPower',
      min: 0.2,
      max: 4,
      step: 0.05,
    });
  }
  if (uniforms.uWeedBase) {
    weeds.addBinding(uniforms.uWeedBase, 'value', { label: 'base', ...color });
  }
  if (uniforms.uWeedTip) {
    weeds.addBinding(uniforms.uWeedTip, 'value', { label: 'tip', ...color });
  }

  const resetStones = addMaterialBinding(
    folder,
    shallows.stones,
    'stoneMaterial',
  );
  const resetWeeds = addMaterialBinding(folder, shallows.weeds, 'weedMaterial');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    shallows.applyDefaults();
    visible.stones = true;
    visible.weeds = true;
    visible.showColliders = false;
    shallows.showColliders(false);
    shallows.stones.visible = true;
    shallows.weeds.visible = true;
    resetStones();
    resetWeeds();
    folder.refresh();
  });
}
