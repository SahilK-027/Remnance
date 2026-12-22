import type { FolderApi } from 'tweakpane';
import type HandTorch from '../../../Entities/Torch/HandTorch';
import type TorchSwitch from '../../../Entities/Torch/TorchSwitch';
import { addMaterialBinding } from '../materialBinding';

export function addTorchPanel(
  parent: FolderApi,
  torch: HandTorch,
  torchSwitch: TorchSwitch,
): void {
  const folder = parent.addFolder({ title: 'Torch', expanded: false });
  folder.addBinding(torchSwitch, 'isLit', { label: 'lit', readonly: true });
  folder.addButton({ title: 'Light or put away' }).on('click', () => {
    torchSwitch.toggle();
  });
  folder.addBinding(torch.root, 'position', {
    x: { min: -1, max: 1, step: 0.001 },
    y: { min: -1, max: 1, step: 0.001 },
    z: { min: -1, max: 1, step: 0.001 },
  });
  folder.addBinding(torch.root, 'rotation', {
    x: { min: -Math.PI, max: Math.PI, step: 0.01 },
    y: { min: -Math.PI, max: Math.PI, step: 0.01 },
    z: { min: -Math.PI, max: Math.PI, step: 0.01 },
  });
  addMaterialBinding(folder, torch.root, 'torch');
}
