import { REGIONS } from '../../Config/regions';

export function shrineName(region: number): string {
  return `${REGIONS.names[region] ?? ''} Shrine`;
}
