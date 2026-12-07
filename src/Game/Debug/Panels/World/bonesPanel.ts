import type { FolderApi } from 'tweakpane';
import { BONES } from '../../../../Config/bones';
import type Bones from '../../../World/Bones/Bones';
import { addMaterialBinding } from '../materialBinding';

export function addBonesPanel(parent: FolderApi, bones: Bones): void {
  const folder = parent.addFolder({ title: 'Bones', expanded: false });
  const view = { showColliders: false };
  folder.addBinding(bones.group, 'visible');
  const format = (value: number): string => value.toFixed(0);

  folder.addBinding(view, 'showColliders').on('change', ({ value }) => {
    bones.showColliders(value);
  });
  folder.addBinding(bones, 'colliderCount', { readonly: true, format });

  const visits = folder.addFolder({ title: 'Go to', expanded: false });
  BONES.skeletons.forEach((skeleton, index) => {
    visits.addButton({ title: skeleton.name }).on('click', () => {
      bones.visit(index);
    });
  });

  const look = folder.addFolder({ title: 'Look', expanded: false });
  const { uniforms } = bones.look;
  look.addBinding(uniforms.uBoneAoStrength, 'value', {
    label: 'occlusion',
    min: 0,
    max: 1,
    step: 0.01,
  });
  look.addBinding(uniforms.uBoneGrainScale, 'value', {
    label: 'stain scale',
    min: 0.05,
    max: 2,
    step: 0.01,
  });
  look.addBinding(uniforms.uBoneDirtHeight, 'value', {
    label: 'dirt height',
    min: 0,
    max: 4,
    step: 0.05,
  });
  look.addBinding(bones.look.material, 'roughness', {
    min: 0,
    max: 1,
    step: 0.01,
  });

  const resetMaterial = addMaterialBinding(folder, bones.group);

  folder.addButton({ title: 'Reset' }).on('click', () => {
    resetMaterial();
    bones.look.resetLook();
    view.showColliders = false;
    bones.group.visible = true;
    bones.showColliders(false);
    folder.refresh();
  });
}
