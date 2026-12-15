import type * as THREE from 'three';
import type { FolderApi } from 'tweakpane';
import ShadingSwap from '../../Utils/ShadingSwap';
import { SHADINGS } from '../../Utils/shading';

export function addMaterialBinding(
  folder: FolderApi,
  roots: THREE.Object3D | readonly THREE.Object3D[],
  label = 'material',
): () => void {
  const swap = new ShadingSwap(roots);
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
