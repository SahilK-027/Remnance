import * as THREE from 'three';
import { LAYERS } from '../../Config/layers';
import type { Drawable } from '../../Types/warmUp';
import { isBare } from './isBare';

function fill(object: Drawable): (() => void) | null {
  if (!isBare(object)) return null;
  if (object instanceof THREE.InstancedMesh) {
    object.count = Math.min(1, object.instanceMatrix.count);
    return () => {
      object.count = 0;
    };
  }
  const { geometry } = object;
  if (!(geometry instanceof THREE.InstancedBufferGeometry)) return null;
  geometry.instanceCount = 1;
  return () => {
    geometry.instanceCount = 0;
  };
}

/** Lets a hidden or empty object be drawn once; call what it returns to put it back. */
export function revealObject(object: Drawable): () => void {
  const { frustumCulled } = object;
  const undo = [
    (): void => {
      object.frustumCulled = frustumCulled;
      object.layers.disable(LAYERS.warmUp);
    },
  ];
  object.frustumCulled = false;
  object.layers.enable(LAYERS.warmUp);
  const empty = fill(object);
  if (empty) undo.push(empty);
  let node: THREE.Object3D | null = object;
  while (node) {
    const hidden = node;
    if (!hidden.visible) {
      hidden.visible = true;
      undo.push(() => {
        hidden.visible = false;
      });
    }
    node = node.parent;
  }
  return () => {
    for (const step of undo.reverse()) step();
  };
}
