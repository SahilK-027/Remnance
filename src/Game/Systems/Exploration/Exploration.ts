import { EXPLORATION } from '../../../Config/mainMap';
import { TERRAIN } from '../../../Config/terrain';
import type { ExplorationSave } from '../../../Types/mainMap';
import type Trail from '../Trail/Trail';

export default class Exploration {
  private readonly visited: Set<number>;

  public constructor(save: ExplorationSave, trail: Trail) {
    this.visited = new Set(save.segments);
    for (let i = 0; i < trail.count; i++) {
      const [x, z] = trail.pointAt(i);
      this.visit(x, z);
    }
  }

  public get percent(): number {
    return Math.floor((this.visited.size / Exploration.total) * 100);
  }

  public get saveState(): ExplorationSave {
    return { segments: [...this.visited] };
  }

  public visit(x: number, z: number): boolean {
    const segment = Exploration.segmentAt(x, z);
    if (segment === null || this.visited.has(segment)) return false;
    this.visited.add(segment);
    return true;
  }

  public static get total(): number {
    return EXPLORATION.rings.reduce((sum, count) => sum + count, 0);
  }

  private static segmentAt(x: number, z: number): number | null {
    const { rings } = EXPLORATION;
    const reach = Math.hypot(x, z) / TERRAIN.islandRadius;
    const ring = Math.floor(reach * rings.length);
    const count = rings[ring];
    if (count === undefined) return null;
    const turn = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
    const first = rings.slice(0, ring).reduce((sum, inner) => sum + inner, 0);
    return first + Math.min(count - 1, Math.floor(turn * count));
  }
}
