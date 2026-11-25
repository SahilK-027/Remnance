import type { FolderApi } from 'tweakpane';
import { KEY_BINDINGS } from '../../../../Config/input';
import type { Action } from '../../../../Types/input';
import type Input from '../../../Core/Input';

export function addInputPanel(parent: FolderApi, input: Input): void {
  const folder = parent.addFolder({ title: 'Input', expanded: false });

  for (const action of Object.keys(KEY_BINDINGS) as Action[]) {
    const state = {
      get held(): boolean {
        return input.isHeld(action);
      },
    };
    folder.addBinding(state, 'held', {
      label: action,
      readonly: true,
      interval: 50,
    });
  }
}
