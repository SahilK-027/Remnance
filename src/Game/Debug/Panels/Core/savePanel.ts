import type { FolderApi } from 'tweakpane';
import type Pause from '../../../Core/Pause';
import type Save from '../../../Save/Save';

export function addSavePanel(
  parent: FolderApi,
  save: Save,
  pause: Pause,
): void {
  const folder = parent.addFolder({ title: 'Save', expanded: false });

  folder.addBinding(save, 'isDirty', { readonly: true });
  folder.addButton({ title: 'Store pauseOnBlur' }).on('click', () => {
    save.set('settings', { pauseOnBlur: pause.pauseOnBlur });
  });
  folder.addButton({ title: 'Reset progress' }).on('click', () => {
    save.reset();
  });
}
