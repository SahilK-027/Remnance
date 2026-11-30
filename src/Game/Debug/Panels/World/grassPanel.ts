import type { FolderApi } from 'tweakpane';
import type Grass from '../../../World/Grass/Grass';
import { addMaterialBinding } from '../materialBinding';

export function addGrassPanel(parent: FolderApi, grass: Grass): void {
  const folder = parent.addFolder({ title: 'Grass', expanded: false });
  const { params } = grass;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    grass.applyParams();
    folder.refresh();
  };
  const color = { color: { type: 'float' } } as const;
  const slider = (
    target: FolderApi,
    key: keyof typeof params,
    min: number,
    max: number,
    step: number,
  ): void => {
    target.addBinding(params, key, { min, max, step }).on('change', apply);
  };

  folder.addBinding(grass.group, 'visible');
  const resetMaterial = addMaterialBinding(folder, grass.group);

  const reach = folder.addFolder({ title: 'Reach', expanded: false });
  reach
    .addBinding(params, 'tileSize', { min: 20, max: 60, step: 1 })
    .on('change', (event) => {
      if (event.last) apply();
    });
  reach
    .addBinding(params, 'density', { min: 0.5, max: 2.5, step: 0.05 })
    .on('change', (event) => {
      if (event.last) apply();
    });
  reach.addBinding(grass, 'bladeCount', { readonly: true, format });
  slider(reach, 'fadeRadius', 4, 28.8, 0.1);
  slider(reach, 'lodDistance', 0, 30, 0.5);
  slider(reach, 'forwardBias', 0, 10, 0.1);
  reach.addBinding(grass, 'chunkCount', { readonly: true, format });
  reach.addBinding(grass, 'visibleChunkCount', { readonly: true, format });

  const look = folder.addFolder({ title: 'Look', expanded: false });
  look.addBinding(params.colors, 'dark', color).on('change', apply);
  look.addBinding(params.colors, 'light', color).on('change', apply);
  look.addBinding(params.colors, 'paintDark', color).on('change', apply);
  look.addBinding(params.colors, 'paintLight', color).on('change', apply);
  slider(look, 'height', 0.1, 2, 0.01);
  slider(look, 'lean', 0, 1, 0.01);
  slider(look, 'presenceThreshold', 0, 1, 0.01);
  slider(look, 'presenceSoftness', 0, 0.5, 0.01);
  look.addBinding(params, 'useForestCover').on('change', apply);

  const season = folder.addFolder({ title: 'Season', expanded: false });
  slider(season, 'seasonHeight', 0, 2, 0.01);
  slider(season, 'seasonDry', 0, 1, 0.01);
  slider(season, 'seasonTint', 0, 2, 0.01);
  slider(season, 'seasonDensity', 0, 1, 0.01);
  slider(season, 'tipBleach', 0, 1, 0.01);
  slider(season, 'driftRusset', 0, 1, 0.01);

  const wind = folder.addFolder({ title: 'Wind', expanded: false });
  slider(wind, 'windWaveStrength', -2, 2, 0.05);
  slider(wind, 'windBaseStrength', 0, 3, 0.05);

  const push = folder.addFolder({ title: 'Push', expanded: false });
  slider(push, 'pushRadius', 0.5, 6, 0.1);
  slider(push, 'pushStrength', 0, 20, 0.1);
  push.addBinding(params, 'velocitySmoothing', {
    min: 0.01,
    max: 1,
    step: 0.01,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    grass.resetParams();
    resetMaterial();
    grass.group.visible = true;
    folder.refresh();
  });
}
