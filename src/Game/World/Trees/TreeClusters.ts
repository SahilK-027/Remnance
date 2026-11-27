import type { PlacementSet } from '../../../Types/placement';
import type TreeModel from './TreeModel';

export default class TreeClusters {
  private static readonly GROUND_FIELD = 1;
  private static readonly SCALE_FIELD = 4;
  private static readonly CLUSTER_FIELD = 5;
  private static readonly SPHERE_MARGIN = 2; // m, so a cluster on the frustum edge never pops

  private readonly memberStart: Uint32Array; // first member of each cluster, plus one end
  private readonly memberType: Uint8Array;
  private readonly memberInstance: Uint32Array;

  public readonly positions: Float32Array; // centre x, z per cluster
  public readonly sphereY: Float32Array; // bounding sphere centre height
  public readonly sphereRadius: Float32Array;
  public readonly loaded: Uint8Array;
  public readonly target: Int8Array; // detail level by distance
  public readonly shown: Int8Array; // detail level drawn, -1 when hidden
  public readonly fadeFrom: Int8Array; // level fading out, -1 when none
  public readonly fadeEnd: Float32Array; // s on the grow clock when fadeFrom is dropped

  public constructor(
    positions: Float32Array,
    placement: PlacementSet,
    models: readonly TreeModel[],
  ) {
    const count = positions.length / 2;
    const treeCount = placement.types.reduce(
      (sum, rows) => sum + rows.length / placement.fieldCount,
      0,
    );
    this.positions = positions;
    this.memberStart = new Uint32Array(count + 1);
    this.memberType = new Uint8Array(treeCount);
    this.memberInstance = new Uint32Array(treeCount);
    this.sphereY = new Float32Array(count);
    this.sphereRadius = new Float32Array(count);
    this.loaded = new Uint8Array(count);
    this.target = new Int8Array(count);
    this.shown = new Int8Array(count).fill(-1);
    this.fadeFrom = new Int8Array(count).fill(-1);
    this.fadeEnd = new Float32Array(count);

    this.setMembers(placement);
    this.setSpheres(placement, models);
  }

  public get count(): number {
    return this.loaded.length;
  }

  public forEachMember(
    cluster: number,
    visit: (type: number, instance: number) => void,
  ): void {
    const end = this.memberStart[cluster + 1] ?? 0;
    for (let member = this.memberStart[cluster] ?? 0; member < end; member++) {
      visit(this.memberType[member] ?? 0, this.memberInstance[member] ?? 0);
    }
  }

  private setMembers(placement: PlacementSet): void {
    const { fieldCount } = placement;
    const forEachTree = (
      visit: (cluster: number, type: number, instance: number) => void,
    ): void => {
      placement.types.forEach((rows, type) => {
        for (
          let instance = 0;
          instance < rows.length / fieldCount;
          instance++
        ) {
          visit(
            rows[instance * fieldCount + TreeClusters.CLUSTER_FIELD] ?? 0,
            type,
            instance,
          );
        }
      });
    };

    forEachTree((cluster) => {
      this.memberStart[cluster + 1] = (this.memberStart[cluster + 1] ?? 0) + 1;
    });
    for (let cluster = 1; cluster < this.memberStart.length; cluster++) {
      this.memberStart[cluster] =
        (this.memberStart[cluster] ?? 0) + (this.memberStart[cluster - 1] ?? 0);
    }
    const fill = this.memberStart.slice(0, -1);
    forEachTree((cluster, type, instance) => {
      const member = fill[cluster] ?? 0;
      this.memberType[member] = type;
      this.memberInstance[member] = instance;
      fill[cluster] = member + 1;
    });
  }

  private setSpheres(
    placement: PlacementSet,
    models: readonly TreeModel[],
  ): void {
    const { fieldCount } = placement;
    for (let cluster = 0; cluster < this.loaded.length; cluster++) {
      const centerX = this.positions[cluster * 2] ?? 0;
      const centerZ = this.positions[cluster * 2 + 1] ?? 0;
      let bottom = Infinity;
      let top = -Infinity;
      let reach = 0;
      this.forEachMember(cluster, (type, instance) => {
        const rows = placement.types[type];
        const model = models[type];
        if (!rows || !model) return;
        const row = instance * fieldCount;
        const ground = rows[row + TreeClusters.GROUND_FIELD] ?? 0;
        const scale = rows[row + TreeClusters.SCALE_FIELD] ?? 1;
        const dx = (rows[row] ?? 0) - centerX;
        const dz = (rows[row + 2] ?? 0) - centerZ;
        bottom = Math.min(bottom, ground);
        top = Math.max(top, ground + model.halfHeight * scale * 2);
        reach = Math.max(reach, Math.hypot(dx, dz) + model.radius * scale);
      });
      const halfSpan = (top - bottom) / 2;
      this.sphereY[cluster] = (bottom + top) / 2;
      this.sphereRadius[cluster] =
        Math.hypot(reach, halfSpan) + TreeClusters.SPHERE_MARGIN;
    }
  }
}
