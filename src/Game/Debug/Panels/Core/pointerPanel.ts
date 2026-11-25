import type { FolderApi } from 'tweakpane';
import type Pointer from '../../../Core/Pointer';

export function addPointerPanel(parent: FolderApi, pointer: Pointer): void {
  const folder = parent.addFolder({ title: 'Pointer', expanded: false });

  for (const button of ['left', 'right', 'middle'] as const) {
    const state = {
      get held(): boolean {
        return pointer.isHeld(button);
      },
    };
    folder.addBinding(state, 'held', {
      label: button,
      readonly: true,
      interval: 50,
    });
  }
}
