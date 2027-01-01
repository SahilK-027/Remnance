import * as THREE from 'three';
import { BEES } from '../../../Config/bees';
import type { TrunkHit } from '../../../Types/archery';
import type HeightField from '../../World/Terrain/HeightField';
import type Trees from '../../World/Trees/Trees';
import TreeTrunks from '../../World/Trees/TreeTrunks';

export default class HiveLanding {
  private static readonly REACH = 3.5; // from the middle of the trunk
  private static readonly TURNS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2];
  private static readonly TURN_COST = 0.3; // extra slide it accepts to avoid turning
  private static readonly HEIGHTS = [-0.2, 0.1, 0.35, 0.7]; // above the foot of the tree
  private static readonly SIDES = [-1, 0, 1];

  private readonly heightField: HeightField;
  private readonly trees: Trees;
  private readonly origin: THREE.Vector3;
  private readonly inward: THREE.Vector3;
  private readonly hit: TrunkHit;

  public constructor(heightField: HeightField, trees: Trees) {
    this.heightField = heightField;
    this.trees = trees;
    this.origin = new THREE.Vector3();
    this.inward = new THREE.Vector3();
    this.hit = TreeTrunks.createHit();
  }

  public find({ x, z }: THREE.Vector3, out: THREE.Vector3): void {
    const foot = this.nearestFoot(x, z);
    out.set(x, 0, z);
    if (foot) {
      const own = Math.hypot(x - foot.x, z - foot.z);
      const heading = Math.atan2(x - foot.x, z - foot.z);
      let least = Infinity;
      for (const turn of HiveLanding.TURNS) {
        const yaw = heading + turn;
        const away = Math.max(own, this.clearAt(foot, yaw));
        const cost = away + Math.abs(turn) * HiveLanding.TURN_COST;
        if (cost >= least) continue;
        least = cost;
        out.x = foot.x + Math.sin(yaw) * away;
        out.z = foot.z + Math.cos(yaw) * away;
      }
    }
    out.y = this.heightField.getHeight(out.x, out.z);
  }

  private nearestFoot(x: number, z: number): THREE.Vector3 | null {
    let foot: THREE.Vector3 | null = null;
    let nearest = Infinity;
    this.trees.forEachTree(x, z, HiveLanding.REACH, (tree) => {
      const distance = Math.hypot(tree.x - x, tree.z - z);
      if (distance >= nearest) return;
      nearest = distance;
      foot = new THREE.Vector3(tree.x, tree.ground, tree.z);
    });
    return foot;
  }

  private clearAt(foot: THREE.Vector3, yaw: number): number {
    const { REACH, HEIGHTS, SIDES } = HiveLanding;
    const { landRadius } = BEES.hive;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    this.inward.set(-sin, 0, -cos);
    let trunk = 0;
    for (const height of HEIGHTS)
      for (const side of SIDES) {
        this.origin.set(
          foot.x + sin * REACH + cos * side * landRadius,
          foot.y + height,
          foot.z + cos * REACH - sin * side * landRadius,
        );
        this.trees.raycastTrunks(this.origin, this.inward, REACH, this.hit);
        if (this.hit.hit) trunk = Math.max(trunk, REACH - this.hit.distance);
      }
    return trunk + landRadius;
  }
}
