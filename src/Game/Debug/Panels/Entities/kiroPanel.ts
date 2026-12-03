import type { FolderApi } from 'tweakpane';
import type Kiro from '../../../Entities/Kiro/Kiro';
import { addMaterialBinding } from '../materialBinding';

export function addKiroPanel(parent: FolderApi, kiro: Kiro): void {
  const folder = parent.addFolder({ title: 'Kiro', expanded: false });
  folder.addBinding(kiro, 'isTamed', { label: 'tamed', readonly: true });
  folder.addBinding(kiro, 'health', {
    label: 'hp',
    readonly: true,
    format: (value: number) => value.toFixed(0),
  });

  folder.addButton({ title: 'Teleport to Inyo' }).on('click', () => {
    kiro.teleport();
  });
  folder.addButton({ title: 'Sic' }).on('click', () => {
    kiro.answer('sic');
  });
  folder.addButton({ title: 'Stay' }).on('click', () => {
    kiro.answer('stay');
  });
  folder.addButton({ title: 'Bite (1 hp)' }).on('click', () => {
    kiro.takeHit(1);
  });
  folder.addButton({ title: 'Knock out' }).on('click', () => {
    kiro.knockOut();
  });
  folder.addButton({ title: 'Feed (stand up)' }).on('click', () => {
    kiro.revive();
  });
  folder.addButton({ title: 'Info to console' }).on('click', () => {
    console.table(kiro.info());
  });

  const resetMaterial = addMaterialBinding(folder, kiro.bodies, 'kiro');

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    folder.refresh();
  });
}
