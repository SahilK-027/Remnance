import type { FolderApi } from 'tweakpane';
import type PostFx from '../../../PostFx/PostFx';

export function addPostFxPanel(parent: FolderApi, postFx: PostFx): void {
  const folder = parent.addFolder({ title: 'PostFx', expanded: false });
  const { bloom, godRays, sprint, grade, heat } = postFx.params;

  const stagesFolder = folder.addFolder({ title: 'Stages', expanded: true });
  for (const key of [
    'enabled',
    'bloom',
    'godRays',
    'sprint',
    'toneMapping',
    'grade',
  ] as const) {
    stagesFolder.addBinding(postFx.params.stages, key);
  }

  folder.addBinding(postFx, 'sunOnScreen', { readonly: true });
  folder.addBinding(postFx, 'sprintStrength', { readonly: true });
  folder.addBinding(postFx.params, 'exposure', {
    min: 0.5,
    max: 3,
    step: 0.01,
  });

  const bloomFolder = folder.addFolder({ title: 'Bloom', expanded: false });
  bloomFolder.addBinding(bloom, 'threshold', { min: 0, max: 10, step: 0.05 });
  bloomFolder.addBinding(bloom, 'smoothing', { min: 0, max: 2, step: 0.01 });
  bloomFolder.addBinding(bloom, 'intensity', { min: 0, max: 1, step: 0.005 });
  bloomFolder.addBinding(bloom, 'radius', { min: 0, max: 1, step: 0.01 });

  const raysFolder = folder.addFolder({ title: 'God rays', expanded: false });
  raysFolder.addBinding(godRays, 'blur');
  raysFolder.addBinding(godRays, 'resolutionScale', {
    options: { quarter: 0.25, half: 0.5, full: 1 },
  });
  raysFolder.addBinding(godRays, 'sunFog');
  raysFolder.addBinding(godRays, 'density', { min: 0, max: 1, step: 0.01 });
  raysFolder.addBinding(godRays, 'decay', { min: 0, max: 1, step: 0.01 });
  raysFolder.addBinding(godRays, 'weight', { min: 0, max: 1, step: 0.01 });
  raysFolder.addBinding(godRays, 'exposure', { min: 0, max: 2, step: 0.01 });
  raysFolder.addBinding(godRays, 'clampMax', { min: 0, max: 2, step: 0.01 });

  const sprintFolder = folder.addFolder({ title: 'Sprint', expanded: false });
  sprintFolder.addBinding(sprint, 'fovBoost', { min: 0, max: 20, step: 0.5 });
  sprintFolder.addBinding(sprint, 'smoothing', {
    min: 0.005,
    max: 0.5,
    step: 0.005,
  });
  sprintFolder.addBinding(sprint, 'blurRadius', {
    min: 0,
    max: 0.1,
    step: 0.001,
  });
  sprintFolder.addBinding(sprint, 'softness', {
    min: 0,
    max: 0.02,
    step: 0.0005,
  });
  for (const key of [
    'innerRest',
    'innerSprint',
    'outerRest',
    'outerSprint',
  ] as const) {
    sprintFolder.addBinding(sprint, key, { min: 0, max: 1.5, step: 0.01 });
  }

  const gradeFolder = folder.addFolder({ title: 'Grade', expanded: false });
  gradeFolder.addBinding(grade, 'split', { min: 0, max: 1, step: 0.01 });
  gradeFolder.addBinding(grade, 'shadowTintStrength', {
    min: 0,
    max: 1,
    step: 0.01,
  });
  gradeFolder.addBinding(grade, 'highlightTintStrength', {
    min: 0,
    max: 1,
    step: 0.01,
  });
  gradeFolder.addBinding(grade, 'vignette', { min: 0, max: 0.5, step: 0.01 });
  for (const phase of ['day', 'golden', 'night'] as const) {
    const phaseFolder = gradeFolder.addFolder({
      title: phase,
      expanded: false,
    });
    phaseFolder.addBinding(grade.exposure, phase, {
      label: 'exposure',
      min: 0.5,
      max: 1.6,
      step: 0.01,
    });
    phaseFolder.addBinding(grade.saturation, phase, {
      label: 'saturation',
      min: 0.6,
      max: 1.4,
      step: 0.01,
    });
    phaseFolder.addBinding(grade.contrast, phase, {
      label: 'contrast',
      min: 0.8,
      max: 1.3,
      step: 0.01,
    });
  }

  const heatFolder = folder.addFolder({
    title: 'Heat view (binoculars)',
    expanded: false,
  });
  heatFolder.addBinding(heat, 'glow', { min: 0, max: 1.5, step: 0.01 });
  heatFolder.addBinding(heat, 'patches', { min: 0, max: 0.5, step: 0.01 });
  for (const phase of ['day', 'golden', 'night'] as const) {
    heatFolder.addBinding(heat.midtone, phase, {
      label: `${phase} midtone`,
      min: 0.01,
      max: 1,
      step: 0.01,
    });
  }

  folder.addButton({ title: 'Reset' }).on('click', () => {
    postFx.reset();
    folder.refresh();
  });
}
