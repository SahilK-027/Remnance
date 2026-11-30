import type { FolderApi } from 'tweakpane';
import type Lighting from '../../../World/Lighting';

export function addLightingPanel(parent: FolderApi, lighting: Lighting): void {
  const folder = parent.addFolder({ title: 'Lighting', expanded: false });
  const { key, shadow } = lighting.params;
  const apply = (): void => {
    lighting.applyParams();
  };

  const keyFolder = folder.addFolder({ title: 'Key', expanded: false });
  keyFolder.addBinding(key, 'distance', { min: 1, max: 30, step: 0.1 });
  keyFolder.addBinding(key, 'minElevation', {
    min: 0.05,
    max: Math.PI / 2,
    step: 0.01,
  });

  const shadowFolder = folder.addFolder({ title: 'Shadow', expanded: false });
  shadowFolder
    .addBinding(shadow, 'bias', { min: -0.01, max: 0.01, step: 0.00001 })
    .on('change', apply);
  shadowFolder
    .addBinding(shadow, 'normalBias', { min: 0, max: 0.2, step: 0.001 })
    .on('change', apply);
  shadowFolder
    .addBinding(shadow, 'radius', { min: 0, max: 10, step: 0.1 })
    .on('change', apply);
  shadowFolder
    .addBinding(shadow, 'size', { min: 2, max: 50, step: 1 })
    .on('change', apply);
  shadowFolder.addBinding(shadow, 'floor', { min: 0, max: 1, step: 0.01 });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    lighting.resetParams();
    folder.refresh();
  });
}
