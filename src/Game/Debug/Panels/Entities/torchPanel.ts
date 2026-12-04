import type { FolderApi } from 'tweakpane';
import type PetTorch from '../../../Entities/Pets/PetTorch';

export function addTorchPanel(parent: FolderApi, torch: PetTorch): void {
  const folder = parent.addFolder({ title: 'Torch', expanded: false });
  folder.addBinding(torch, 'isLit', { label: 'lit at night' });
}
