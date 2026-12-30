import { VILLAGES } from '../../../Config/villages';
import type { VillageHouse, VillageSite } from '../../../Types/villages';

export interface HouseSpot {
  readonly site: VillageSite;
  readonly house: VillageHouse;
}

function covers(house: VillageHouse, x: number, z: number): boolean {
  const awayX = Math.abs(x - house.x);
  const awayZ = Math.abs(z - house.z);
  return 'radius' in house
    ? Math.hypot(awayX, awayZ) < house.radius
    : awayX < house.halfX && awayZ < house.halfZ;
}

/** The village house over a spot, its upper floors and roof included. */
export function houseAt(x: number, z: number): HouseSpot | null {
  for (const site of VILLAGES.sites) {
    const houses: readonly VillageHouse[] = site.houses;
    const house = houses.find((each) => covers(each, x - site.x, z - site.z));
    if (house) return { site, house };
  }
  return null;
}
