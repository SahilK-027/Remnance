import type { FolderApi } from 'tweakpane';
import type { FrameCap } from '../../../../Types/core';
import type Time from '../../../Core/Time';

export function addTimePanel(parent: FolderApi, time: Time): void {
  const folder = parent.addFolder({ title: 'Time', expanded: false });
  const initial: FrameCap = time.frameCap;
  const params = { frameCap: initial };

  const frameCap = folder
    .addBinding(params, 'frameCap', {
      options: { auto: 'auto', off: 'off', half: 'half' },
    })
    .on('change', ({ value }) => {
      time.setFrameCap(value);
    });
  folder.addBinding(time, 'isCapped', { readonly: true });

  folder.addButton({ title: 'Reset' }).on('click', () => {
    params.frameCap = initial;
    frameCap.refresh();
  });
}
