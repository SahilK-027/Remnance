import type { FolderApi } from 'tweakpane';
import type Renderer from '../../Core/Renderer';
import type Time from '../../Core/Time';

export function addStatsPanel(
  parent: FolderApi,
  time: Time,
  renderer: Renderer,
): void {
  const folder = parent.addFolder({ title: 'Stats' });
  const { render } = renderer.instance.info;
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(time, 'fps', { readonly: true, format });
  folder.addBinding(render, 'calls', { readonly: true, format });
  folder.addBinding(render, 'triangles', { readonly: true, format });
}
