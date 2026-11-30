import type { FolderApi } from 'tweakpane';
import type { DayPhase } from '../../../../Types/dayNight';
import type DayNight from '../../../World/Sky/DayNight';
import type Sky from '../../../World/Sky/Sky';

const PHASES: readonly DayPhase[] = ['night', 'dawn', 'day', 'dusk'];

export function addSkyPanel(
  parent: FolderApi,
  sky: Sky,
  dayNight: DayNight,
): void {
  const folder = parent.addFolder({ title: 'Sky', expanded: false });
  const invalidate = (): void => {
    dayNight.invalidate();
  };
  const color = { color: { type: 'float' } } as const;

  folder.addBinding(dayNight, 'hour', { min: 0, max: 24, step: 0.1 });
  folder.addBinding(dayNight, 'realMinutesPerCycle', {
    min: 1,
    max: 120,
    step: 1,
  });
  folder.addBinding(dayNight, 'dayCount', { readonly: true, format: String });
  folder.addBinding(sky.moon, 'phaseName', { readonly: true });
  folder.addBinding(sky, 'rotationSpeed', { min: 0, max: 0.1, step: 0.001 });

  const presets = folder.addFolder({ title: 'Phases', expanded: false });
  for (const phase of PHASES) {
    const preset = dayNight.presets[phase];
    const phaseFolder = presets.addFolder({ title: phase, expanded: false });
    for (const key of [
      'skyColor',
      'horizonColor',
      'fogColor',
      'cloudsColor',
      'keyLightColor',
      'fillLightColor',
      'backLightColor',
    ] as const) {
      phaseFolder.addBinding(preset, key, color).on('change', invalidate);
    }
    phaseFolder
      .addBinding(preset, 'keyLightIntensity', { min: 0, max: 20, step: 0.1 })
      .on('change', invalidate);
    phaseFolder
      .addBinding(preset, 'fillLightIntensity', { min: 0, max: 5, step: 0.05 })
      .on('change', invalidate);
    phaseFolder
      .addBinding(preset, 'backLightIntensity', { min: 0, max: 5, step: 0.05 })
      .on('change', invalidate);
    phaseFolder
      .addBinding(preset, 'environmentIntensity', {
        min: 0,
        max: 5,
        step: 0.01,
      })
      .on('change', invalidate);
    const fog = phaseFolder.addFolder({ title: 'Fog', expanded: false });
    fog
      .addBinding(preset, 'fogScatterDensity', {
        min: 0,
        max: 0.6,
        step: 0.005,
      })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogExtinctionDensity', {
        min: 0,
        max: 0.6,
        step: 0.005,
      })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogScatterFalloff', {
        min: 0.02,
        max: 0.8,
        step: 0.01,
      })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogExtinctionFalloff', {
        min: 0.02,
        max: 0.8,
        step: 0.01,
      })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogStartDistance', { min: 0, max: 120, step: 1 })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogInscatterStrength', {
        min: 0,
        max: 2,
        step: 0.02,
      })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogCeiling', { min: 0, max: 400, step: 5 })
      .on('change', invalidate);
    fog
      .addBinding(preset, 'fogCeilingFade', { min: 1, max: 200, step: 1 })
      .on('change', invalidate);
  }

  const sun = folder.addFolder({ title: 'Sun', expanded: false });
  sun.addBinding(sky.sun.uniforms.uSunRadius, 'value', {
    label: 'radius',
    min: 1,
    max: 20,
    step: 0.5,
  });
  sun.addBinding(sky.sun.uniforms.uSunGlowIntensity, 'value', {
    label: 'glowIntensity',
    min: 0,
    max: 5,
    step: 0.1,
  });

  const moon = folder.addFolder({ title: 'Moon', expanded: false });
  moon.addBinding(sky.moon.uniforms.uMoonRadius, 'value', {
    label: 'radius',
    min: 1,
    max: 15,
    step: 0.5,
  });

  const stars = folder.addFolder({ title: 'Stars', expanded: false });
  const starUniforms = sky.stars.uniforms;
  stars.addBinding(starUniforms.uStarsDensity, 'value', {
    label: 'density',
    min: 0.1,
    max: 2,
    step: 0.1,
  });
  stars.addBinding(starUniforms.uStarsBrightness, 'value', {
    label: 'brightness',
    min: 0,
    max: 3,
    step: 0.1,
  });
  stars.addBinding(starUniforms.uStarsTwinkleSpeed, 'value', {
    label: 'twinkleSpeed',
    min: 0,
    max: 20,
    step: 0.1,
  });
  stars.addBinding(starUniforms.uStarsTwinkleAmount, 'value', {
    label: 'twinkleAmount',
    min: 0,
    max: 1,
    step: 0.05,
  });
  stars.addBinding(starUniforms.uStarsColor, 'value', {
    label: 'color',
    ...color,
  });

  const clouds = folder.addFolder({ title: 'Clouds', expanded: false });
  const cloudUniforms = sky.clouds.uniforms;
  clouds.addBinding(sky.clouds.mesh, 'visible');
  clouds.addBinding(cloudUniforms.uCloudCoverage, 'value', {
    label: 'coverage',
    min: 0,
    max: 1,
    step: 0.01,
  });
  clouds.addBinding(cloudUniforms.uCloudScale, 'value', {
    label: 'scale',
    min: 0.2,
    max: 3,
    step: 0.05,
  });
  clouds.addBinding(cloudUniforms.uCloudSpeed, 'value', {
    label: 'speed',
    min: 0,
    max: 5,
    step: 0.05,
  });
  clouds.addBinding(cloudUniforms.uCloudFloor, 'value', {
    label: 'floor',
    min: 0,
    max: 0.8,
    step: 0.01,
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    dayNight.resetPresets();
    sky.reset();
    sky.clouds.mesh.visible = true;
    folder.refresh();
  });
}
