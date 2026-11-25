import type { FolderApi } from 'tweakpane';
import type Pause from '../../../Core/Pause';

export function addPausePanel(parent: FolderApi, pause: Pause): void {
  const folder = parent.addFolder({ title: 'Pause', expanded: false });
  const initial = pause.pauseOnBlur;
  const params = { paused: false, pauseOnBlur: initial };

  folder.addBinding(pause, 'isPaused', { readonly: true });
  folder.addBinding(params, 'paused').on('change', ({ value }) => {
    if (value) pause.add('debug');
    else pause.remove('debug');
  });
  folder.addBinding(params, 'pauseOnBlur').on('change', ({ value }) => {
    pause.setPauseOnBlur(value);
  });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    params.paused = false;
    params.pauseOnBlur = initial;
    folder.refresh();
  });
}
