import { DUCKS } from '../../../Config/ducks';
import { WATER } from '../../../Config/water';
import type { DuckHome, DuckPlace } from '../../../Types/ducks';
import type Regions from '../../Sim/Regions/Regions';
import type HeightField from '../../World/Terrain/HeightField';

export default class DuckWaters {
  private static readonly SIDES = 12;
  private static readonly WAY_STEP = 8;
  private static readonly OVER_LAND = 60; // score lost when the way down crosses land

  private readonly heightField: HeightField;
  private readonly regions: Regions;
  private readonly landings: ReadonlyMap<DuckHome, readonly DuckPlace[]>;

  public constructor(heightField: HeightField, regions: Regions) {
    this.heightField = heightField;
    this.regions = regions;
    this.landings = new Map(
      DUCKS.homes.map((home) => [home, this.findLandings(home)]),
    );
  }

  public ground(x: number, z: number): number {
    return this.heightField.getHeight(x, z);
  }

  public surface(x: number, z: number): number {
    return Math.max(WATER.level, this.ground(x, z));
  }

  public isOpen(x: number, z: number): boolean {
    const { minDepth, borderMargin } = DUCKS.water;
    return (
      WATER.level - this.ground(x, z) > minDepth &&
      this.regions.borderDistance(x, z) > borderMargin
    );
  }

  public canMove(from: DuckPlace, x: number, z: number): boolean {
    if (this.isOpen(x, z)) return true;
    return (
      !this.isOpen(from.x, from.z) &&
      this.ground(x, z) < this.ground(from.x, from.z)
    );
  }

  public isOpenAhead({ x, z }: DuckPlace, yaw: number, reach: number): boolean {
    return this.isOpen(x + Math.sin(yaw) * reach, z + Math.cos(yaw) * reach);
  }

  public pickLanding(
    home: DuckHome,
    from: DuckPlace,
    threat: DuckPlace | null,
    random: () => number,
  ): DuckPlace | null {
    const { nearest, clearance } = DUCKS.landing;
    let best: DuckPlace | null = null;
    let bestScore = -Infinity;
    for (const spot of this.landings.get(home) ?? []) {
      if (Math.hypot(spot.x - from.x, spot.z - from.z) < nearest) continue;
      const away = threat
        ? Math.hypot(spot.x - threat.x, spot.z - threat.z)
        : Infinity;
      if (away < clearance) continue;
      let score = (threat ? Math.min(away, 70) : 0) + random() * 40;
      if (score <= bestScore) continue;
      if (!this.isFinalWayOpen(from, spot)) score -= DuckWaters.OVER_LAND;
      if (score <= bestScore || !this.isWayClear(from, spot)) continue;
      best = spot;
      bestScore = score;
    }
    return best;
  }

  private findLandings(home: DuckHome): DuckPlace[] {
    const { reach, step, maxDepth, room, borderMargin } = DUCKS.landing;
    const spots: DuckPlace[] = [{ x: home.x, z: home.z }];
    for (let x = home.x - reach; x <= home.x + reach; x += step)
      for (let z = home.z - reach; z <= home.z + reach; z += step) {
        if (Math.hypot(x - home.x, z - home.z) > reach) continue;
        if (!this.isOpen(x, z)) continue;
        if (WATER.level - this.ground(x, z) > maxDepth) continue;
        if (this.regions.borderDistance(x, z) < borderMargin) continue;
        if (!this.isOpenAround(x, z, room)) continue;
        if (!this.isOpenAround(x, z, room / 2)) continue;
        spots.push({ x, z });
      }
    return spots;
  }

  private isOpenAround(x: number, z: number, radius: number): boolean {
    for (let side = 0; side < DuckWaters.SIDES; side++) {
      const angle = (side / DuckWaters.SIDES) * Math.PI * 2;
      if (!this.isOpenAhead({ x, z }, angle, radius)) return false;
    }
    return true;
  }

  private isFinalWayOpen(from: DuckPlace, to: DuckPlace): boolean {
    const back = Math.atan2(from.x - to.x, from.z - to.z);
    for (let reach: number = DUCKS.landing.finalWay; reach > 0; reach -= 2)
      if (!this.isOpenAhead(to, back, reach)) return false;
    return true;
  }

  private isWayClear(from: DuckPlace, to: DuckPlace): boolean {
    const { crossMargin, maxClimb } = DUCKS.landing;
    const steps = Math.ceil(
      Math.hypot(to.x - from.x, to.z - from.z) / DuckWaters.WAY_STEP,
    );
    for (let i = 1; i <= steps; i++) {
      const x = from.x + ((to.x - from.x) * i) / steps;
      const z = from.z + ((to.z - from.z) * i) / steps;
      if (this.regions.borderDistance(x, z) < crossMargin) return false;
      if (this.ground(x, z) - WATER.level > maxClimb) return false;
    }
    return true;
  }
}
