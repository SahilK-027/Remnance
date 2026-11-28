import type { PlacementSet } from '../../../Types/placement';

export default class ClusterMembers {
  private readonly memberStart: Uint32Array; // first member of each cluster, plus one end
  private readonly memberType: Uint8Array;
  private readonly memberInstance: Uint32Array;
  private readonly clusterField: number; // column of the cluster index in each row

  public constructor(
    placement: PlacementSet,
    clusterCount: number,
    clusterField: number,
  ) {
    const memberCount = placement.types.reduce(
      (sum, rows) => sum + rows.length / placement.fieldCount,
      0,
    );
    this.memberStart = new Uint32Array(clusterCount + 1);
    this.memberType = new Uint8Array(memberCount);
    this.memberInstance = new Uint32Array(memberCount);
    this.clusterField = clusterField;
    this.setMembers(placement);
  }

  public forEach(
    cluster: number,
    visit: (type: number, instance: number) => void,
  ): void {
    const end = this.memberStart[cluster + 1] ?? 0;
    for (let member = this.memberStart[cluster] ?? 0; member < end; member++) {
      visit(this.memberType[member] ?? 0, this.memberInstance[member] ?? 0);
    }
  }

  public forEachInstance(
    cluster: number,
    visit: (instance: number) => void,
  ): void {
    const end = this.memberStart[cluster + 1] ?? 0;
    for (let member = this.memberStart[cluster] ?? 0; member < end; member++) {
      visit(this.memberInstance[member] ?? 0);
    }
  }

  private setMembers(placement: PlacementSet): void {
    const { fieldCount } = placement;
    const forEachRow = (
      visit: (cluster: number, type: number, instance: number) => void,
    ): void => {
      placement.types.forEach((rows, type) => {
        const count = rows.length / fieldCount;
        for (let instance = 0; instance < count; instance++) {
          visit(
            rows[instance * fieldCount + this.clusterField] ?? 0,
            type,
            instance,
          );
        }
      });
    };

    forEachRow((cluster) => {
      this.memberStart[cluster + 1] = (this.memberStart[cluster + 1] ?? 0) + 1;
    });
    for (let cluster = 1; cluster < this.memberStart.length; cluster++) {
      this.memberStart[cluster] =
        (this.memberStart[cluster] ?? 0) + (this.memberStart[cluster - 1] ?? 0);
    }
    const fill = this.memberStart.slice(0, -1);
    forEachRow((cluster, type, instance) => {
      const member = fill[cluster] ?? 0;
      this.memberType[member] = type;
      this.memberInstance[member] = instance;
      fill[cluster] = member + 1;
    });
  }
}
