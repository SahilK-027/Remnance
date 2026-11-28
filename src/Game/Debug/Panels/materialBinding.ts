import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import { SHADINGS, ShadingSwap } from '../../Utils/shading';

export function addMaterialBinding(
  folder: FolderApi,
  root: THREE.Object3D,
  label = 'material',
): () => void {
  const swap = new ShadingSwap(root);
  const state = { material: swap.initial };
  const options = Object.fromEntries(SHADINGS.map((kind) => [kind, kind]));
  folder
    .addBinding(state, 'material', { label, options })
    .on('change', ({ value }) => {
      swap.apply(value);
    });
  return () => {
    state.material = swap.initial;
    swap.reset();
  };
}
