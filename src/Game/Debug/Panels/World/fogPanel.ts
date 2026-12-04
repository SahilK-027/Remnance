import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type Fog from '../../../World/Fog/Fog';
import type DayNight from '../../../World/Sky/DayNight';

export function addFogPanel(
  parent: FolderApi,
  fog: Fog,
  dayNight: DayNight,
): void {
  const folder = parent.addFolder({ title: 'Fog', expanded: false });
  const { override, uniforms } = fog;
  const uniform = (name: string): THREE.IUniform => {
    const found = uniforms[name];
    if (!found) throw new Error(`Fog uniform "${name}" is missing`);
    return found;
  };

  folder.addBinding(fog, 'interior', { readonly: true });
  folder.addBinding(fog, 'canopy', { readonly: true });

  const live = folder.addFolder({ title: 'Override', expanded: false });
  live.addBinding(override, 'enabled').on('change', ({ value }) => {
    if (value) fog.seedOverride(dayNight.current);
    live.refresh();
  });
  live.addBinding(override, 'fogScatterDensity', {
    min: 0,
    max: 0.6,
    step: 0.005,
  });
  live.addBinding(override, 'fogExtinctionDensity', {
    min: 0,
    max: 0.6,
    step: 0.005,
  });
  live.addBinding(override, 'fogScatterFalloff', {
    min: 0.02,
    max: 0.8,
    step: 0.01,
  });
  live.addBinding(override, 'fogExtinctionFalloff', {
    min: 0.02,
    max: 0.8,
    step: 0.01,
  });
  live.addBinding(override, 'fogStartDistance', { min: 0, max: 120, step: 1 });
  live.addBinding(override, 'fogInscatterStrength', {
    min: 0,
    max: 2,
    step: 0.02,
  });
  live.addBinding(override, 'fogCeiling', { min: 0, max: 400, step: 5 });
  live.addBinding(override, 'fogCeilingFade', { min: 1, max: 200, step: 1 });

  const look = folder.addFolder({ title: 'Look', expanded: false });
  look.addBinding(uniform('uFogAerialDesat'), 'value', {
    label: 'aerialDesat',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniform('uFogSkyMatch'), 'value', {
    label: 'skyMatch',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniform('uFogLuminance'), 'value', {
    label: 'luminance',
    min: 0,
    max: 0.5,
    step: 0.005,
  });
  look.addBinding(uniform('uFogMilk'), 'value', {
    label: 'milk',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniform('uFogMax'), 'value', {
    label: 'max',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniform('uFogCeilingRay'), 'value', {
    label: 'ceilingRay',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniform('uFogAirDensity'), 'value', {
    label: 'airDensity',
    min: 0,
    max: 0.005,
    step: 0.0001,
  });
  look.addBinding(uniform('uFogAirStart'), 'value', {
    label: 'airStart',
    min: 0,
    max: 400,
    step: 1,
  });
  look.addBinding(uniform('uFogAirMax'), 'value', {
    label: 'airMax',
    min: 0,
    max: 1,
    step: 0.01,
  });

  const canopy = folder.addFolder({ title: 'Canopy', expanded: false });
  canopy.addBinding(uniform('uCanopyShade'), 'value', {
    label: 'shade',
    min: 0,
    max: 1,
    step: 0.01,
  });
  canopy.addBinding(uniform('uCanopyTop'), 'value', {
    label: 'top',
    min: 1,
    max: 40,
    step: 0.5,
  });
  canopy.addBinding(uniform('uCanopyFleckScale'), 'value', {
    label: 'fleckScale',
    min: 0.05,
    max: 1,
    step: 0.01,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    fog.resetLook();
    folder.refresh();
  });
}
