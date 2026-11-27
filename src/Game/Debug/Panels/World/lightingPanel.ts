import type { FolderApi } from 'tweakpane';
import type Lighting from '../../../World/Lighting';

export function addLightingPanel(parent: FolderApi, lighting: Lighting): void {
  const folder = parent.addFolder({ title: 'Lighting', expanded: false });
  const shadow = lighting.key.shadow;
  const box = { size: shadow.camera.right };

  const key = folder.addFolder({ title: 'Key', expanded: false });
  key.addBinding(lighting.key, 'intensity', { min: 0, max: 20, step: 0.1 });
  key.addBinding(lighting.key, 'color', { color: { type: 'float' } });
  key.addBinding(lighting.orbit, 'angle', { min: -Math.PI, max: Math.PI });
  key.addBinding(lighting.orbit, 'radius', { min: 1, max: 20, step: 0.1 });
  key.addBinding(lighting.orbit, 'height', { min: 1, max: 20, step: 0.1 });

  const shadows = folder.addFolder({ title: 'Shadow', expanded: false });
  shadows.addBinding(shadow, 'bias', { min: -0.01, max: 0.01, step: 0.00001 });
  shadows.addBinding(shadow, 'normalBias', { min: 0, max: 0.2, step: 0.001 });
  shadows.addBinding(shadow, 'radius', { min: 0, max: 10, step: 0.1 });
  shadows
    .addBinding(box, 'size', { min: 2, max: 50, step: 1 })
    .on('change', ({ value }) => {
      lighting.setShadowSize(value);
    });

  for (const [title, light] of [
    ['Fill', lighting.fill],
    ['Back', lighting.back],
  ] as const) {
    const side = folder.addFolder({ title, expanded: false });
    side.addBinding(light, 'intensity', { min: 0, max: 5, step: 0.1 });
    side.addBinding(light, 'color', { color: { type: 'float' } });
  }
}
