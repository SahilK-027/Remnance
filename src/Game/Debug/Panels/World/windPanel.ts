import type { FolderApi } from 'tweakpane';
import type Wind from '../../../World/Wind/Wind';

export function addWindPanel(parent: FolderApi, wind: Wind): void {
  const folder = parent.addFolder({ title: 'Wind', expanded: false });
  const { params } = wind;
  const format = (value: number): string => value.toFixed(2);

  folder.addBinding(params, 'dynamic');
  folder.addBinding(params, 'baseAngle', { min: 0, max: 360, step: 1 });
  folder.addBinding(params, 'baseSpeed', { min: 0, max: 10, step: 0.1 });
  folder.addBinding(params, 'gustStrength', { min: 0, max: 1, step: 0.01 });
  folder.addBinding(params, 'gustFrequency', { min: 0, max: 2, step: 0.01 });
  folder.addBinding(params, 'turbulence', { min: 0, max: 1, step: 0.01 });
  folder.addBinding(params, 'multiplier', { min: 0.1, max: 3, step: 0.1 });
  folder.addBinding(wind, 'season', {
    options: {
      spring: 'spring',
      rain: 'rain',
      autumn: 'autumn',
      winter: 'winter',
    },
  });

  const state = folder.addFolder({ title: 'State', expanded: false });
  state.addBinding(wind, 'speed', { readonly: true, format });
  state.addBinding(wind, 'sustainedSpeed', { readonly: true, format });
  state.addBinding(wind, 'gust', { readonly: true, format });
  state.addBinding(wind, 'angle', { readonly: true, format });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    wind.resetParams();
    wind.season = 'spring';
    folder.refresh();
  });
}
