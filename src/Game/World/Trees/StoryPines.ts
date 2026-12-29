import type * as THREE from 'three';
import { STORY_PINES } from '../../../Config/storyPines';
import InstanceBatch from '../Placement/InstanceBatch';
import { placementMatrices } from '../Placement/placementMatrices';
import type HeightField from '../Terrain/HeightField';
import type TreeModel from './TreeModel';

export default class StoryPines {
  private static readonly FIELDS = 5; // x, ground, z, yaw, size, as in the tree placement
  private static readonly TURN = 2.4; // between one pine and the next, so no two look alike

  private readonly geometry: THREE.BufferGeometry;
  private readonly batch: InstanceBatch;

  public constructor(
    { geometry, materials, halfHeight }: TreeModel,
    heightField: HeightField,
    grownAttributes: readonly string[],
    grownAt: number,
  ) {
    this.geometry = geometry.clone();
    this.batch = new InstanceBatch(
      this.geometry,
      materials,
      placementMatrices(
        StoryPines.rows(heightField),
        StoryPines.FIELDS,
        halfHeight,
      ),
      grownAttributes,
    );
    for (let pine = 0; pine < STORY_PINES.length; pine++) {
      this.batch.load(pine);
      for (const attribute of grownAttributes.keys())
        this.batch.setValue(pine, attribute, grownAt);
    }
    this.batch.flush();
  }

  public get mesh(): THREE.InstancedMesh {
    return this.batch.mesh;
  }

  public destroy(): void {
    this.batch.destroy();
    this.geometry.dispose();
  }

  private static rows(heightField: HeightField): Float32Array {
    return Float32Array.from(
      STORY_PINES.flatMap(([x, z, size], index) => [
        x,
        heightField.getHeight(x, z),
        z,
        index * StoryPines.TURN,
        size,
      ]),
    );
  }
}
