import { VILLAGES } from '../../Config/villages';
import type { VillageSite } from '../../Types/villages';

export function nearestVillage(
  x: number,
  z: number,
  within: number,
): VillageSite | null {
  let nearest: VillageSite | null = null;
  let best = within;
  for (const site of VILLAGES.sites) {
    const distance = Math.hypot(x - site.x - site.middle, z - site.z);
    if (distance >= best) continue;
    best = distance;
    nearest = site;
  }
  return nearest;
}
