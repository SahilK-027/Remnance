import type { FolderApi } from 'tweakpane';
import {
  FOLIAGE_REACHES,
  QUALITY_TIER_ORDER,
} from '../../../../Config/quality';
import type Quality from '../../../Core/Quality';
import type Viewport from '../../../Core/Viewport';

export function addQualityPanel(
  parent: FolderApi,
  quality: Quality,
  viewport: Viewport,
): void {
  const folder = parent.addFolder({ title: 'Quality', expanded: false });
  const options = (names: readonly string[]): Record<string, string> =>
    Object.fromEntries(['auto', ...names].map((name) => [name, name]));

  folder.addBinding(quality, 'choice', {
    options: options(QUALITY_TIER_ORDER),
  });
  folder.addBinding(quality, 'foliageChoice', {
    label: 'foliage',
    options: options(Object.keys(FOLIAGE_REACHES)),
  });
  folder.addBinding(quality, 'tier', { readonly: true });
  folder.addBinding(quality, 'foliageReach', {
    label: 'reach',
    readonly: true,
  });
  folder.addBinding(viewport, 'dpr', { readonly: true });
  folder.addBinding(quality, 'gpu', { readonly: true });
  folder.addBinding(quality, 'guess', { readonly: true });
  folder.addBinding(quality, 'measured', { readonly: true });
  folder.addBinding(quality, 'isWatching', {
    label: 'watching',
    readonly: true,
  });
  folder.addBinding(quality, 'lastFps', {
    label: 'window fps',
    readonly: true,
    format: (value: number): string => value.toFixed(1),
  });
  folder.addButton({ title: 'Reset' }).on('click', () => {
    quality.reset();
    folder.refresh();
  });
}
