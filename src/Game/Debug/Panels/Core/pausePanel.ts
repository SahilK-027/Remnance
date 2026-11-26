import type { FolderApi } from 'tweakpane';
import type Pause from '../../../Core/Pause';

export function addPausePanel(parent: FolderApi, pause: Pause): void {
  const folder = parent.addFolder({ title: 'Pause', expanded: false });
  const initial = pause.pauseOnBlur;
  const state = { paused: false, pauseOnBlur: initial };

  folder.addBinding(pause, 'isPaused', { readonly: true });
  folder.addBinding(state, 'paused').on('change', ({ value }) => {
    if (value) pause.add('debug');
    else pause.remove('debug');
  });
  folder.addBinding(state, 'pauseOnBlur').on('change', ({ value }) => {
    pause.setPauseOnBlur(value);
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    state.paused = false;
    state.pauseOnBlur = initial;
    folder.refresh();
  });
}
