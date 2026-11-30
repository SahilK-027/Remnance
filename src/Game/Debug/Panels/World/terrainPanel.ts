import type { FolderApi } from 'tweakpane';
import type Terrain from '../../../World/Terrain/Terrain';
import type TerrainMaterial from '../../../World/Terrain/TerrainMaterial';
import { addMaterialBinding } from '../materialBinding';

export function addTerrainPanel(
  parent: FolderApi,
  terrain: Terrain,
  ground: TerrainMaterial,
): void {
  const folder = parent.addFolder({ title: 'Terrain', expanded: false });
  const state = { lodTint: false, rain: 0 };

  folder.addBinding(state, 'lodTint').on('change', ({ value }) => {
    terrain.setDebugTint(value);
  });

  const resetMaterial = addMaterialBinding(folder, terrain.group);

  const look = folder.addFolder({ title: 'Ground', expanded: false });
  const uniform = (name: string): { value: unknown } => {
    const found = ground.uniforms[name];
    if (!found) throw new Error(`Terrain uniform "${name}" is missing`);
    return found;
  };
  const color = { color: { type: 'float' } } as const;
  for (const name of [
    'uDirtColor1',
    'uDirtColor2',
    'uRockColor1',
    'uRockColor2',
    'uSandColor1',
    'uSandColor2',
    'uUnderwaterShallow',
    'uUnderwaterDeep',
  ]) {
    look.addBinding(uniform(name), 'value', { label: name.slice(1), ...color });
  }
  for (const [name, max] of [
    ['uDirtStrength', 1],
    ['uCliffColorStrength', 1],
    ['uCliffNormalStrength', 3],
    ['uCliffAoStrength', 1],
    ['uSandColorStrength', 1],
    ['uSandNormalStrength', 3],
    ['uSandAoStrength', 1],
    ['uWetnessDarken', 1],
    ['uWetnessSpecular', 2],
  ] as const) {
    look.addBinding(uniform(name), 'value', {
      label: name.slice(1),
      min: 0,
      max,
      step: 0.01,
    });
  }
  look
    .addBinding(state, 'rain', { min: 0, max: 1, step: 0.01 })
    .on('change', ({ value }) => {
      ground.setRain(value);
    });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.lodTint = false;
    terrain.setDebugTint(false);
    resetMaterial();
    state.rain = 0;
    ground.setRain(0);
    ground.applyDefaults();
    folder.refresh();
  });
}
