import type { FolderApi } from 'tweakpane';
import type Lighting from '../../../World/Lighting';

export function addLightingPanel(parent: FolderApi, lighting: Lighting): void {
  const folder = parent.addFolder({ title: 'Lighting', expanded: false });
  const { key, shadow, fill, back } = lighting.params;
  const apply = (): void => {
    lighting.applyParams();
  };
  const color = { color: { type: 'float' } } as const;

  const keyFolder = folder.addFolder({ title: 'Key', expanded: false });
  keyFolder
    .addBinding(key, 'intensity', { min: 0, max: 20, step: 0.1 })
    .on('change', apply);
  keyFolder.addBinding(key, 'color', color).on('change', apply);
  keyFolder.addBinding(key, 'orbitAngle', { min: -Math.PI, max: Math.PI });
  keyFolder.addBinding(key, 'orbitRadius', { min: 1, max: 20, step: 0.1 });
  keyFolder.addBinding(key, 'orbitHeight', { min: 1, max: 20, step: 0.1 });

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

  for (const [title, light] of [
    ['Fill', fill],
    ['Back', back],
  ] as const) {
    const side = folder.addFolder({ title, expanded: false });
    side
      .addBinding(light, 'intensity', { min: 0, max: 5, step: 0.1 })
      .on('change', apply);
    side.addBinding(light, 'color', color).on('change', apply);
  }

  folder.addButton({ title: 'Reset' }).on('click', () => {
    lighting.resetParams();
    folder.refresh();
  });
}
