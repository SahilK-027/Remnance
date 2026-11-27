import type { FolderApi } from 'tweakpane';
import type Trees from '../../../World/Trees/Trees';

export function addTreesPanel(parent: FolderApi, trees: Trees): void {
  const folder = parent.addFolder({ title: 'Trees', expanded: false });
  const format = (value: number): string => value.toFixed(0);

  folder
    .addBinding(trees.params, 'activeRadius', { min: 40, max: 500, step: 10 })
    .on('change', () => {
      trees.applyParams();
    });
  folder.addBinding(trees, 'totalCount', { readonly: true, format });
  folder.addBinding(trees, 'activeCount', { readonly: true, format });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    trees.resetParams();
    folder.refresh();
  });
}
