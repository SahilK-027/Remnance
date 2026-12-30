import type * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { SHRINE_WARM_UP } from '../../../Config/shrines';
import type { ShrineShapes } from '../../../Types/shrines';
import { meshesOf } from '../../Utils/gltf';
import { inSlices } from '../../Utils/inSlices';

/** Copies every mesh shape of the models into place, before a hall needs it. */
export async function placeShapes(
  models: readonly GLTF[],
  isStopped: () => boolean,
): Promise<ShrineShapes> {
  const { sliceMs } = SHRINE_WARM_UP;
  const shapes = new Map<THREE.Mesh, THREE.BufferGeometry>();
  await inSlices(models.flatMap(meshesOf), { sliceMs, isStopped }, (mesh) => {
    shapes.set(mesh, mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
  });
  return shapes;
}
