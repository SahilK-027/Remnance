import type * as THREE from 'three';
import type { ScatterConfig, ScatterType } from '../../../Types/placement';
import InstanceBatch from './InstanceBatch';
import type InstanceView from './InstanceView';
import PointGrid from './PointGrid';

export default class Scatter {
  private activeRadius: number;
  private readonly unloadMargin: number;
  private readonly minMove: number;
  private readonly batches: InstanceBatch[];
  private readonly typePositions: Float32Array[]; // x, z per instance, per type
  private readonly itemType: Uint16Array; // grid point to type
  private readonly itemInstance: Uint32Array; // grid point to instance
  private readonly grid: PointGrid;
  private lastX: number;
  private lastZ: number;
  private hasUpdated: boolean;

  public readonly meshes: THREE.InstancedMesh[];

  public constructor(types: readonly ScatterType[], config: ScatterConfig) {
    this.activeRadius = config.activeRadius;
    this.unloadMargin = config.unloadMargin;
    this.minMove = config.minMove;
    this.lastX = 0;
    this.lastZ = 0;
    this.hasUpdated = false;

    this.batches = types.map(
      (type) => new InstanceBatch(type.geometry, type.material, type.matrices),
    );
    this.typePositions = types.map((type) => type.positions);
    this.meshes = this.batches.map((batch) => batch.mesh);

    const total = this.totalCount;
    this.itemType = new Uint16Array(total);
    this.itemInstance = new Uint32Array(total);
    this.grid = new PointGrid(
      this.flattenPositions(total),
      Math.round(config.activeRadius * 0.5),
    );
  }

  public get totalCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.totalCount, 0);
  }

  public get activeCount(): number {
    return this.batches.reduce((sum, batch) => sum + batch.activeCount, 0);
  }

  public get drawnCount(): number {
    return this.meshes.reduce((sum, mesh) => sum + mesh.count, 0);
  }

  public setActiveRadius(radius: number): void {
    this.activeRadius = radius;
    this.hasUpdated = false;
  }

  public prepareRender(view: InstanceView): void {
    for (const batch of this.batches) {
      batch.arrange(view, true);
      batch.flush();
    }
  }

  public update(x: number, z: number): void {
    const moveX = x - this.lastX;
    const moveZ = z - this.lastZ;
    const { minMove } = this;
    if (this.hasUpdated && moveX * moveX + moveZ * moveZ < minMove * minMove) {
      return;
    }
    this.hasUpdated = true;
    this.lastX = x;
    this.lastZ = z;

    this.unloadFar(x, z);
    this.grid.forEachNear(x, z, this.activeRadius, this.loadItem);
    for (const batch of this.batches) batch.flush();
  }

  public destroy(): void {
    for (const batch of this.batches) batch.destroy();
  }

  private readonly loadItem = (item: number): void => {
    this.batches[this.itemType[item] ?? 0]?.load(this.itemInstance[item] ?? 0);
  };

  private flattenPositions(total: number): Float32Array {
    const positions = new Float32Array(total * 2);
    let item = 0;
    this.typePositions.forEach((typePositions, type) => {
      positions.set(typePositions, item * 2);
      for (let instance = 0; instance < typePositions.length / 2; instance++) {
        this.itemType[item] = type;
        this.itemInstance[item] = instance;
        item++;
      }
    });
    return positions;
  }

  private unloadFar(x: number, z: number): void {
    const { activeRadius, unloadMargin } = this;
    const unloadSq = activeRadius * activeRadius + unloadMargin * unloadMargin;
    this.batches.forEach((batch, type) => {
      const positions = this.typePositions[type];
      if (!positions) return;
      let slot = 0;
      while (slot < batch.activeCount) {
        const instance = batch.instanceAt(slot);
        const dx = (positions[instance * 2] ?? 0) - x;
        const dz = (positions[instance * 2 + 1] ?? 0) - z;
        if (dx * dx + dz * dz > unloadSq) batch.unload(instance);
        else slot++;
      }
    });
  }
}
