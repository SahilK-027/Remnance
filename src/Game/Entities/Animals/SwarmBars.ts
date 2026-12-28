import * as THREE from 'three';
import { HEALTH_BAR } from '../../../Config/healthBar';
import type { SwarmLook } from '../../../Types/animals';
import type { AimSight } from '../../../Types/archery';
import type { FoeSpot } from '../../../Types/wolves';
import { sightGap } from '../../Systems/Archery/sightGap';
import HealthBars from './HealthBars';

export default class SwarmBars {
  private static readonly SIGHT_RADIUS = 0.7;
  private static readonly FOLLOW_RATE = 6;

  private readonly bars: HealthBars;
  private readonly tops: Map<number, THREE.Vector3>; // above the highest one, per swarm
  private readonly goal: THREE.Vector3;

  public locked: FoeSpot | null; // where the one is that the next cut should hit
  public sight: AimSight | null; // while the bow is aimed

  public constructor(scene: THREE.Scene) {
    this.bars = new HealthBars(scene, HEALTH_BAR);
    this.tops = new Map();
    this.goal = new THREE.Vector3();
    this.locked = null;
    this.sight = null;
  }

  public hide(): void {
    this.bars.hide();
  }

  public show({ id, live, size, hasNoticed }: SwarmLook, delta: number): void {
    if (!hasNoticed && live.length === size) {
      this.tops.delete(id);
      return;
    }
    const top = this.follow(id, live, delta);
    if (!top) return;
    const mark = !hasNoticed
      ? 'none'
      : this.isTarget(live)
        ? 'locked'
        : 'hunting';
    this.bars.show(id, top, live.length / size, mark);
  }

  public update(delta: number): void {
    this.bars.update(delta);
  }

  public destroy(): void {
    this.bars.destroy();
    this.tops.clear();
  }

  private isTarget(live: readonly THREE.Vector3[]): boolean {
    const { locked, sight } = this;
    return live.some(
      (spot) =>
        spot === locked ||
        (sight !== null &&
          sightGap(sight, spot, SwarmBars.SIGHT_RADIUS) < Infinity),
    );
  }

  private follow(
    id: number,
    live: readonly THREE.Vector3[],
    delta: number,
  ): THREE.Vector3 | null {
    const top = this.tops.get(id);
    if (live.length === 0) return top ?? null;
    const { goal } = this;
    goal.set(0, 0, 0);
    let highest = -Infinity;
    for (const spot of live) {
      goal.add(spot);
      highest = Math.max(highest, spot.y);
    }
    goal.divideScalar(live.length);
    goal.y = highest;
    if (top)
      return top.lerp(goal, 1 - Math.exp(-SwarmBars.FOLLOW_RATE * delta));
    const first = goal.clone();
    this.tops.set(id, first);
    return first;
  }
}
