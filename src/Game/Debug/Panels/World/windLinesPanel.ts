import type { FolderApi } from 'tweakpane';
import type WindLines from '../../../World/WindLines/WindLines';

export function addWindLinesPanel(
  parent: FolderApi,
  windLines: WindLines,
): void {
  const folder = parent.addFolder({ title: 'Wind lines', expanded: false });
  const { params } = windLines;
  folder.addBinding(params, 'intervalMin', {
    label: 'intervalMin (ms)',
    min: 100,
    max: 3000,
    step: 100,
  });
  folder.addBinding(params, 'intervalMax', {
    label: 'intervalMax (ms)',
    min: 500,
    max: 8000,
    step: 100,
  });
  folder.addBinding(params, 'duration', {
    label: 'duration (s)',
    min: 1,
    max: 10,
    step: 0.5,
  });
  folder.addBinding(params, 'thickness', {
    label: 'thickness (m)',
    min: 0.02,
    max: 1,
    step: 0.01,
  });
  folder.addBinding(params, 'lengthMax', {
    label: 'lengthMax (m)',
    min: 26,
    max: 80,
    step: 1,
  });
  folder.addBinding(params, 'heightMax', {
    label: 'heightMax (m)',
    min: 0.7,
    max: 5,
    step: 0.1,
  });
  folder.addBinding(params, 'spawnRadius', {
    label: 'sideSpread (m)',
    min: 0,
    max: 50,
    step: 1,
  });
  const format = (value: number): string => value.toFixed(2);
  folder.addBinding(windLines, 'duration', {
    label: 'currentDuration',
    readonly: true,
    format,
  });
  folder.addBinding(windLines, 'inFlight', {
    readonly: true,
    format: (value: number) => value.toFixed(0),
  });
  folder.addButton({ title: 'Spawn gust now' }).on('click', () => {
    windLines.spawn();
  });
  folder.addButton({ title: 'Reset' }).on('click', () => {
    windLines.resetParams();
    folder.refresh();
  });
}
