import type { FolderApi } from 'tweakpane';
import type Bushes from '../../../World/Bushes/Bushes';

export function addBushesPanel(parent: FolderApi, bushes: Bushes): void {
  const folder = parent.addFolder({ title: 'Bushes', expanded: false });
  const { params } = bushes;
  const format = (value: number): string => value.toFixed(0);
  const apply = (): void => {
    bushes.applyParams();
  };
  const color = { color: { type: 'float' } } as const;

  folder
    .addBinding(params, 'activeRadius', { min: 20, max: 200, step: 5 })
    .on('change', apply);
  folder.addBinding(bushes, 'clusterCount', { readonly: true, format });
  folder.addBinding(bushes, 'loadedClusterCount', { readonly: true, format });
  folder.addBinding(bushes, 'drawnLeafCount', { readonly: true, format });

  const look = folder.addFolder({ title: 'Look', expanded: false });
  look.addBinding(params.colors, 'shadow', color).on('change', apply);
  look.addBinding(params.colors, 'mid', color).on('change', apply);
  look.addBinding(params.colors, 'highlight', color).on('change', apply);
  look
    .addBinding(params, 'colorVariation', { min: 0, max: 0.5, step: 0.01 })
    .on('change', apply);
  look
    .addBinding(params, 'variationTiling', { min: 1, max: 200, step: 1 })
    .on('change', apply);

  const wind = folder.addFolder({ title: 'Wind', expanded: false });
  wind
    .addBinding(params, 'breezeScale', { min: 0.1, max: 5, step: 0.05 })
    .on('change', apply);
  wind
    .addBinding(params, 'squallScale', { min: 0.05, max: 2, step: 0.05 })
    .on('change', apply);

  const push = folder.addFolder({ title: 'Push', expanded: false });
  push
    .addBinding(params, 'pushRadius', { min: 0.5, max: 12, step: 0.1 })
    .on('change', apply);
  push
    .addBinding(params, 'pushStrength', { min: 0, max: 4, step: 0.05 })
    .on('change', apply);
  push.addBinding(params, 'velocitySmoothing', {
    min: 0.01,
    max: 1,
    step: 0.01,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    bushes.resetParams();
    folder.refresh();
  });
}
