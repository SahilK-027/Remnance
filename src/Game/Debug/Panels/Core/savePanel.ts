import type { FolderApi } from 'tweakpane';
import type Save from '../../../Save/Save';

export function addSavePanel(parent: FolderApi, save: Save): void {
  const folder = parent.addFolder({ title: 'Save', expanded: false });

  folder.addBinding(save, 'isDirty', { readonly: true });
  folder.addButton({ title: 'Reset progress' }).on('click', () => {
    save.reset();
  });
}
