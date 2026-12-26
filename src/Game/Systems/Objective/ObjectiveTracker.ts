import type * as THREE from 'three';
import { FIELD_NOTICES, OBJECTIVE } from '../../../Config/hud';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import { SHRINES } from '../../../Config/shrines';
import type { ObjectiveView } from '../../../Types/hud';
import type Shrines from '../../World/Shrines/Shrines';
import type RegionUnlock from '../RegionUnlock/RegionUnlock';
import type ShrineKeys from '../ShrineKeys/ShrineKeys';

export default class ObjectiveTracker {
  private readonly regionUnlock: RegionUnlock;
  private readonly shrines: Shrines;
  private readonly keys: ShrineKeys;
  private readonly needsBow: (region: number) => boolean;
  private sinceTick: number;
  private current: ObjectiveView | null;
  private pinned: number | null; // key id picked in the Inventory, wins over the nearest one

  public constructor(
    regionUnlock: RegionUnlock,
    shrines: Shrines,
    keys: ShrineKeys,
    pinnedKey: number | null,
    needsBow: (region: number) => boolean,
  ) {
    this.regionUnlock = regionUnlock;
    this.shrines = shrines;
    this.keys = keys;
    this.needsBow = needsBow;
    this.sinceTick = Number.POSITIVE_INFINITY;
    this.current = null;
    this.pinned = pinnedKey;
  }

  public get pinnedKey(): number | null {
    return this.pinned;
  }

  public get view(): ObjectiveView | null {
    return this.current;
  }

  public pin(key: number): void {
    this.pinned = this.pinned === key ? null : key;
    this.sinceTick = Number.POSITIVE_INFINITY;
  }

  public update(
    delta: number,
    player: THREE.Vector3,
    camera: THREE.Camera,
    isInside: boolean,
  ): boolean {
    this.sinceTick += delta;
    if (this.sinceTick < OBJECTIVE.tick) return false;
    this.sinceTick = 0;
    this.current = isInside ? null : this.build(player, camera);
    return true;
  }

  private build(player: THREE.Vector3, camera: THREE.Camera): ObjectiveView {
    const { regionUnlock, shrines, keys } = this;
    const region = regionUnlock.frontier;
    const shrineX = shrines.positions[region * 2] ?? 0;
    const shrineZ = shrines.positions[region * 2 + 1] ?? 0;
    const name = shrines.siteName(region);
    const tint = SHRINES.sites[region]?.color ?? OBJECTIVE.tint;
    if (regionUnlock.isSealed(region)) {
      const shrine = this.aim(shrineX, shrineZ, player, camera);
      return {
        title:
          shrine.distance < OBJECTIVE.sealedNear
            ? OBJECTIVE.sealedText
            : `Go to the ${name}`,
        count: null,
        route: null,
        reason: `${String(shrine.distance)} m ${shrine.direction}`,
        angle: shrine.angle,
        progress: 1,
        tint,
      };
    }
    if (regionUnlock.isComplete) {
      return {
        title: OBJECTIVE.doneTitle,
        count: null,
        route: null,
        reason: OBJECTIVE.doneReason,
        angle: null,
        progress: 0,
        tint,
      };
    }
    const { perRegion } = SHRINE_KEYS;
    const found = keys.count(region);
    if (this.pinned !== null && keys.saveState.found.includes(this.pinned)) {
      this.pinned = null;
    }
    const pinned = keys.keys.find((entry) => entry.id === this.pinned);
    const key =
      pinned ??
      (found < perRegion ? keys.nearest(region, player.x, player.z) : null);
    if (key) {
      const target = this.aim(key.x, key.z, player, camera);
      const words = key.routeWords ?? OBJECTIVE.keysReason;
      return {
        title: OBJECTIVE.keysTitle,
        count: `${String(found)}/${String(perRegion)}`,
        route: target.distance <= OBJECTIVE.routeNear ? key.route : null,
        reason: `${String(target.distance)} m · ${words}`,
        angle: target.angle,
        progress: found / perRegion,
        tint,
      };
    }
    const shrine = this.aim(shrineX, shrineZ, player, camera);
    return {
      title: `Enter the ${name}`,
      count: null,
      route: null,
      reason: this.needsBow(region)
        ? FIELD_NOTICES.shrineNeedsBow
        : `All ${String(perRegion)} keys found · ${String(shrine.distance)} m ${shrine.direction}`,
      angle: shrine.angle,
      progress: 1,
      tint,
    };
  }

  private aim(
    x: number,
    z: number,
    player: THREE.Vector3,
    camera: THREE.Camera,
  ): { distance: number; direction: string; angle: number } {
    const awayX = x - player.x;
    const awayZ = z - player.z;
    return {
      distance: Math.round(Math.hypot(awayX, awayZ)),
      direction: ObjectiveTracker.compass(awayX, awayZ),
      angle: ObjectiveTracker.bearing(awayX, awayZ, camera),
    };
  }

  private static bearing(
    awayX: number,
    awayZ: number,
    camera: THREE.Camera,
  ): number {
    const matrix = camera.matrixWorld.elements;
    const forward = -(awayX * matrix[8] + awayZ * matrix[10]);
    const right = awayX * matrix[0] + awayZ * matrix[2];
    return Math.atan2(right, forward);
  }

  private static compass(awayX: number, awayZ: number): string {
    const { compass } = OBJECTIVE;
    const step = (Math.PI * 2) / compass.length;
    const index = Math.round(Math.atan2(-awayX, awayZ) / step);
    return compass[(index + compass.length) % compass.length] ?? '';
  }
}
