import { VILLAGES } from '../../../Config/villages';
import type { NavAvoid } from '../../../Types/navigation';
import type { VillageHouse } from '../../../Types/villages';

const CORNER = 0.3; // of a house's half width, the circle that fills each corner
const MARGIN = 0.5; // around every house, so their shoulders stay off open floors too

function circlesIn(house: VillageHouse): readonly NavAvoid[] {
  const { x, z } = house;
  if ('radius' in house) return [{ x, z, radius: house.radius }];
  const { halfX, halfZ } = house;
  const radius = Math.min(halfX, halfZ);
  const spareX = halfX - radius;
  const spareZ = halfZ - radius;
  const corner = radius * CORNER;
  return [
    ...[-1, 0, 1].map((side) => ({
      x: x + side * spareX,
      z: z + side * spareZ,
      radius,
    })),
    ...[-1, 1].flatMap((sideX) =>
      [-1, 1].map((sideZ) => ({
        x: x + sideX * (halfX - corner),
        z: z + sideZ * (halfZ - corner),
        radius: corner,
      })),
    ),
  ];
}

/** The rooms Horo and Kuma are too big for, filled with circles. */
export function houseKeepOuts(): readonly NavAvoid[] {
  return VILLAGES.sites.flatMap((site) =>
    site.houses.flatMap(circlesIn).map(({ x, z, radius }) => ({
      x: site.x + x,
      z: site.z + z,
      radius: radius + MARGIN,
    })),
  );
}
