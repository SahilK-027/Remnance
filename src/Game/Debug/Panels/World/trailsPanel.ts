import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type SandPrints from '../../../World/Trails/SandPrints';
import type SnowCover from '../../../World/Trails/SnowCover';
import type TrailPatch from '../../../World/Trails/TrailPatch';
import { addMaterialBinding } from '../materialBinding';

type Slider = readonly [
  uniform: string,
  label: string,
  min: number,
  max: number,
  step: number,
];

const SAND_SLIDERS: readonly Slider[] = [
  ['uFootDepth', 'printDepth', 0, 0.2, 0.005],
  ['uRimHeight', 'rimHeight', 0, 0.1, 0.005],
  ['uNormalPush', 'reliefStrength', 0, 3, 0.05],
  ['uPrintDarken', 'printDarken', 0.4, 1, 0.02],
  ['uLift', 'lift', 0, 0.15, 0.005],
];

const SNOW_SLIDERS: readonly Slider[] = [
  ['uBaseThickness', 'thickness', 0, 0.5, 0.01],
  ['uMaxSlope', 'maxSlope', 0.1, 1, 0.02],
  ['uFootDepth', 'printDepth', 0, 0.3, 0.005],
  ['uNormalPush', 'reliefStrength', 0, 3, 0.05],
  ['uBumpStrength', 'bumpShading', 0, 3, 0.05],
  ['uSparkle', 'sparkle', 0, 3, 0.02],
  ['uNoiseAmplitude', 'moundHeight', 0, 0.6, 0.01],
  ['uNoiseScale', 'moundFrequency', 0.05, 2, 0.05],
  ['uTrailDarkness', 'printDarken', 0.3, 1, 0.02],
  ['uMaxHeight', 'maxHeight', 0.05, 0.6, 0.01],
  ['uGeoPrintMix', 'printGeometryMix', 0, 1, 0.02],
  ['uSnowNormalStrength', 'textureNormal', 0, 2, 0.05],
  ['uSnowAoStrength', 'textureAo', 0, 1, 0.05],
  ['uSnowMapTiling', 'textureTiling', 0.05, 2, 0.05],
];

export function addTrailsPanel(
  parent: FolderApi,
  sand: SandPrints,
  snow: SnowCover,
): void {
  addSandFolder(parent, sand);
  addSnowFolder(parent, snow);
}

function addSandFolder(parent: FolderApi, sand: SandPrints): void {
  const folder = parent.addFolder({ title: 'Sand prints', expanded: false });
  const state = { wireframe: false };
  folder.addBinding(sand, 'enabled');
  const resetPatch = addPatchToggle(folder, sand.uniforms);
  folder.addBinding(state, 'wireframe').on('change', ({ value }) => {
    sand.material.wireframe = value;
  });
  addSliders(folder, sand.uniforms, SAND_SLIDERS);
  addFade(folder, sand.trail);
  const resetMaterial = addMaterialBinding(folder, sand.mesh);
  folder.addButton({ title: 'Reset' }).on('click', () => {
    sand.applyDefaults();
    state.wireframe = false;
    resetPatch();
    resetMaterial();
    folder.refresh();
  });
}

function addSnowFolder(parent: FolderApi, snow: SnowCover): void {
  const folder = parent.addFolder({ title: 'Snow cover', expanded: false });
  const state = { winter: snow.enabled };
  folder.addBinding(state, 'winter').on('change', ({ value }) => {
    if (value) snow.enable();
    else snow.disable();
  });
  folder.addBinding(snow, 'opacity', { readonly: true });
  const resetPatch = addPatchToggle(folder, snow.uniforms);
  const mask = snow.uniforms.uSnowMask?.value as THREE.Vector2;
  folder.addBinding(mask, 'x', {
    label: 'coverageScale',
    min: 0.001,
    max: 0.1,
    step: 0.001,
  });
  folder.addBinding(mask, 'y', {
    label: 'coverageThreshold',
    min: 0,
    max: 1,
    step: 0.01,
  });
  addSliders(folder, snow.uniforms, SNOW_SLIDERS);
  const color = { color: { type: 'float' } } as const;
  for (const [name, label] of [
    ['uSnowColor', 'color'],
    ['uTrailTint', 'printTint'],
  ] as const) {
    const uniform = snow.uniforms[name];
    if (uniform) folder.addBinding(uniform, 'value', { label, ...color });
  }
  addFade(folder, snow.trail);
  const resetMaterial = addMaterialBinding(folder, snow.mesh);
  folder.addButton({ title: 'Reset' }).on('click', () => {
    snow.applyDefaults();
    resetPatch();
    resetMaterial();
    folder.refresh();
  });
}

function addPatchToggle(
  folder: FolderApi,
  uniforms: Record<string, THREE.IUniform>,
): () => void {
  const state = { showPatch: false };
  folder.addBinding(state, 'showPatch').on('change', ({ value }) => {
    const uniform = uniforms.uDebugPatch;
    if (uniform) uniform.value = value ? 1 : 0;
  });
  return () => {
    state.showPatch = false;
  };
}

function addSliders(
  folder: FolderApi,
  uniforms: Record<string, THREE.IUniform>,
  sliders: readonly Slider[],
): void {
  for (const [name, label, min, max, step] of sliders) {
    const uniform = uniforms[name];
    if (uniform) folder.addBinding(uniform, 'value', { label, min, max, step });
  }
}

function addFade(folder: FolderApi, trail: TrailPatch): void {
  folder.addBinding(trail.params, 'fadeDuration', {
    min: 5,
    max: 600,
    step: 5,
  });
}
