import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import type Water from '../../../World/Water/Water';
import { addMaterialBinding } from '../materialBinding';

type Slider = readonly [
  uniform: string,
  label: string,
  min: number,
  max: number,
  step: number,
];

const LOOK: readonly Slider[] = [
  ['uWaterOpacity', 'shoreOpacity', 0, 1, 0.05],
  ['uWaterOpacityDeep', 'deepOpacity', 0, 1, 0.05],
  ['uColorDepthMax', 'depthGradientMax', 0.25, 10, 0.25],
];

const RIPPLES: readonly Slider[] = [
  ['uRipplesRatio', 'ratio', 0, 1, 0.01],
  ['uRippleFrequency', 'frequency', 1, 40, 0.5],
  ['uRippleOpacity', 'opacity', 0, 5, 0.1],
  ['uShoreMaskThreshold', 'shoreMaskThreshold', 0, 1, 0.01],
  ['uNoiseDepthInfluence', 'noiseDepthInfluence', 0, 0.2, 0.001],
  ['uBreakupMin', 'breakupMin', 0, 1, 0.01],
  ['uBreakupMax', 'breakupMax', 0, 1, 0.01],
  ['uWaterDepthFade', 'depthFade', 0, 1, 0.01],
  ['uNoiseScale1', 'noiseScale1', 1, 100, 1],
  ['uNoiseScale2', 'noiseScale2', 1, 100, 1],
  ['uNoiseSpeed1', 'noiseSpeed1', 0, 2, 0.1],
  ['uNoiseSpeed2', 'noiseSpeed2', 0, 2, 0.1],
  ['uNoiseMix1', 'noiseMix1', 0, 1, 0.05],
  ['uNoiseMix2', 'noiseMix2', 0, 1, 0.05],
  ['uRippleInnerEdge', 'innerEdge', 0, 1, 0.01],
  ['uRippleOuterEdge', 'outerEdge', 0, 1, 0.01],
  ['uDiscardThreshold', 'discardThreshold', 0, 1, 0.01],
];

const DETAIL: readonly Slider[] = [
  ['uDetailAmplitude', 'amplitude', 0, 0.5, 0.01],
  ['uDetailScale', 'noiseScale', 0.01, 0.5, 0.01],
  ['uDetailSpeed', 'speed', 0, 100, 1],
  ['uDetailFadeStart', 'fadeStart', 5, 48, 1],
  ['uDetailFadeEnd', 'fadeEnd', 10, 49, 1],
  ['uSurfaceRatio', 'streaks', 0, 1, 0.05],
  ['uSurfaceScale', 'streakScale', 0.01, 0.3, 0.005],
  ['uSurfaceSpeed', 'streakSpeed', 0, 20, 0.5],
  ['uSurfaceThreshold', 'streakThreshold', 0.3, 0.9, 0.01],
  ['uSurfaceWidth', 'streakWidth', 0.005, 0.3, 0.005],
  ['uSurfaceOpacity', 'streakOpacity', 0, 1, 0.05],
];

const SPLASHES: readonly Slider[] = [
  ['uSplashesRatio', 'intensity', 0, 1, 0.01],
  ['uSplashesNoiseFrequency', 'noiseFrequency', 0.05, 0.5, 0.01],
  ['uSplashesTimeFrequency', 'timeFrequency', 0.1, 2, 0.1],
  ['uSplashesThickness', 'thickness', 0.05, 0.5, 0.01],
  ['uSplashesEdgeAttenuationLow', 'edgeLow', 0, 0.5, 0.01],
  ['uSplashesEdgeAttenuationHigh', 'edgeHigh', 0, 1, 0.01],
];

const TOON_RIPPLES: readonly Slider[] = [
  ['uOpacity', 'opacity', 0, 1, 0.01],
  ['uContactOffset', 'contactOffset', 0, 0.2, 0.005],
  ['uContactWidth', 'contactWidth', 0, 0.2, 0.005],
  ['uContactTravel', 'contactTravel', 0, 0.5, 0.01],
  ['uContactSpeed', 'contactSpeed', 0, 2, 0.05],
  ['uContactBreak', 'contactBreak', 0, 1, 0.01],
  ['uRingCount', 'ringCount', 0, 6, 0.1],
  ['uSpeed', 'speed', 0, 2, 0.05],
  ['uRingWidth', 'ringWidth', 0, 0.5, 0.01],
  ['uBreakupThreshold', 'breakupThreshold', 0, 1, 0.01],
  ['uBreakupScale', 'breakupScale', 0.1, 6, 0.1],
  ['uFleckOpacity', 'fleckOpacity', 0, 1, 0.05],
];

const WATERLINE: readonly Slider[] = [
  ['uWaterlineWidth', 'width', 0, 0.2, 0.005],
  ['uWaterlineIntensity', 'intensity', 0, 5, 0.1],
  ['uWaterlineGlow', 'glow', 0, 0.5, 0.01],
  ['uWobbleAmplitude', 'wobbleAmplitude', 0, 0.5, 0.01],
  ['uWobbleFrequency', 'wobbleFrequency', 0, 10, 0.1],
  ['uWobbleSpeed', 'wobbleSpeed', 0, 5, 0.1],
  ['uFoamSharpness', 'foamSharpness', 0, 1, 0.05],
  ['uUnderwaterDarkness', 'underwaterDarkness', 0, 1, 0.05],
  ['uUnderwaterTransition', 'underwaterTransition', 0.01, 1, 0.01],
];

export function addWaterPanel(parent: FolderApi, water: Water): void {
  const folder = parent.addFolder({ title: 'Water', expanded: false });
  const { uniforms } = water;
  const color = { color: { type: 'float' } } as const;
  const addSliders = (
    target: FolderApi,
    sliders: readonly Slider[],
    source: Record<string, THREE.IUniform> = uniforms,
  ): void => {
    for (const [name, label, min, max, step] of sliders) {
      const uniform = source[name];
      if (uniform)
        target.addBinding(uniform, 'value', { label, min, max, step });
    }
  };
  const addColor = (
    target: FolderApi,
    name: string,
    label: string,
    source: Record<string, THREE.IUniform> = uniforms,
  ): void => {
    const uniform = source[name];
    if (uniform) target.addBinding(uniform, 'value', { label, ...color });
  };
  const addVector = (
    target: FolderApi,
    name: string,
    fields: readonly (readonly [
      key: string,
      label: string,
      min: number,
      max: number,
      step: number,
    ])[],
  ): void => {
    const value = uniforms[name]?.value as Record<string, number>;
    for (const [key, label, min, max, step] of fields) {
      target.addBinding(value, key, { label, min, max, step });
    }
  };

  addColor(folder, 'uWaterColor', 'shoreColor');
  addColor(folder, 'uWaterColorDeep', 'deepColor');
  addSliders(folder, LOOK);
  const wireframe = { wireframe: false };
  const setWireframe = (value: boolean): void => {
    (water.mesh.material as THREE.MeshLambertMaterial).wireframe = value;
  };
  folder.addBinding(wireframe, 'wireframe').on('change', ({ value }) => {
    setWireframe(value);
  });

  const surface = folder.addFolder({
    title: 'Reflection & surface',
    expanded: false,
  });
  const { params } = water.reflection;
  surface.addBinding(params, 'enabled', { label: 'mirror' });
  surface.addBinding(params, 'scale', { min: 0.1, max: 1, step: 0.05 });
  surface.addBinding(params, 'minCssScale', { min: 0.1, max: 1, step: 0.05 });
  surface.addBinding(params, 'updateEvery', { min: 1, max: 4, step: 1 });
  surface.addBinding(params, 'maxDistance', { min: 50, max: 600, step: 10 });
  surface.addBinding(water.reflection, 'rendered', { readonly: true });
  addVector(surface, 'uReflectionParams', [
    ['x', 'strength', 0, 1, 0.01],
    ['y', 'fresnelPower', 0.5, 6, 0.1],
    ['z', 'fresnelMin', 0, 0.5, 0.01],
    ['w', 'distortion', 0, 0.15, 0.005],
  ]);
  addSliders(surface, [['uReflectionShoreFade', 'shoreFade', 0.01, 2, 0.01]]);
  addVector(surface, 'uNormalParams', [
    ['x', 'normalScale', 0.02, 1, 0.01],
    ['y', 'normalSpeed', 0, 6, 0.1],
    ['z', 'normalStrength', 0, 2, 0.01],
  ]);
  surface.addBinding(water.glitter, 'intensity', {
    label: 'glitterDay',
    min: 0,
    max: 5,
    step: 0.05,
  });
  surface.addBinding(water.glitter, 'moonIntensity', {
    label: 'glitterMoon',
    min: 0,
    max: 5,
    step: 0.05,
  });
  addVector(surface, 'uGlitterParams', [
    ['y', 'glitterNarrowness', 0.8, 0.999, 0.001],
    ['z', 'glitterSoftness', 0.001, 0.2, 0.001],
    ['w', 'glitterSheen', 0, 1, 0.01],
  ]);

  const ripples = folder.addFolder({ title: 'Shore ripples', expanded: false });
  addSliders(ripples, RIPPLES);
  addVector(ripples, 'uContactShore', [
    ['x', 'contactPart', 0, 1, 0.01],
    ['y', 'contactLag', 0, 0.1, 0.001],
  ]);

  const toon = folder.addFolder({ title: 'Toon ripples', expanded: false });
  const { toonRipples } = water;
  toon.addBinding(toonRipples.params, 'waveSpeed', {
    min: 0.1,
    max: 3,
    step: 0.05,
  });
  toon.addBinding(toonRipples.params, 'rippleLife', {
    min: 0.2,
    max: 5,
    step: 0.1,
  });
  addSliders(toon, TOON_RIPPLES, toonRipples.uniforms);
  addColor(toon, 'uColor', 'color', toonRipples.uniforms);

  const waterline = folder.addFolder({ title: 'Waterline', expanded: false });
  addSliders(waterline, WATERLINE, water.waterline.uniforms);
  addColor(waterline, 'uWaterlineColor', 'color', water.waterline.uniforms);
  addColor(
    waterline,
    'uUnderwaterTint',
    'underwaterTint',
    water.waterline.uniforms,
  );

  const detail = folder.addFolder({ title: 'Surface detail', expanded: false });
  addSliders(detail, DETAIL);
  addColor(detail, 'uSurfaceColor', 'streakColor');

  const splashes = folder.addFolder({
    title: 'Rain splashes',
    expanded: false,
  });
  addSliders(splashes, SPLASHES);

  const ice = folder.addFolder({ title: 'Ice', expanded: false });
  addSliders(ice, [['uIceRatio', 'coverage', 0, 1, 0.01]]);
  addVector(ice, 'uIceShape', [
    ['x', 'floeSize', 0.8, 8, 0.1],
    ['y', 'shelfDepth', 0.02, 1.5, 0.01],
    ['z', 'floeReach', 0.2, 6, 0.05],
    ['w', 'density', 0, 1, 0.01],
  ]);
  addVector(ice, 'uIceShade', [
    ['x', 'rimWidth', 0.01, 0.4, 0.005],
    ['y', 'snowMottle', 0, 0.5, 0.01],
  ]);
  addColor(ice, 'uIceColor', 'color');
  addColor(ice, 'uIceRimColor', 'rimColor');

  const resetMaterial = addMaterialBinding(folder, water.mesh);
  const resetSpray = addMaterialBinding(folder, water.spray.mesh, 'spray');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    water.applyDefaults();
    water.reflection.resetParams();
    water.setRain(0);
    water.setIce(0);
    resetMaterial();
    resetSpray();
    wireframe.wireframe = false;
    setWireframe(false);
    folder.refresh();
  });
}
