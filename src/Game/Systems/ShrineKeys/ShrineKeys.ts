import * as THREE from 'three';
import { REGIONS } from '../../../Config/regions';
import { SHRINE_KEYS } from '../../../Config/shrineKeys';
import { WATER } from '../../../Config/water';
import type { PlacementSet } from '../../../Types/placement';
import type {
  KeyEntry,
  KeyRoute,
  ShrineKey,
  ShrineKeysEvents,
  ShrineKeysSave,
} from '../../../Types/shrineKeys';
import EventEmitter from '../../Core/EventEmitter';
import KeyOrbs from './KeyOrbs';

export default class ShrineKeys {
  private static readonly FIELDS = 4; // x, ground y, z, region

  private readonly found: Set<number>;
  private readonly routesSeen: Set<KeyRoute>;
  private readonly orbs: KeyOrbs;

  public readonly keys: readonly ShrineKey[];
  public readonly events: EventEmitter<ShrineKeysEvents>;

  public constructor(placement: PlacementSet, save: ShrineKeysSave) {
    this.keys = ShrineKeys.readKeys(placement);
    this.found = new Set(save.found);
    this.routesSeen = new Set(save.routesSeen);
    this.orbs = new KeyOrbs(this.keys, this.found);
    this.events = new EventEmitter();
  }

  public get group(): THREE.Group {
    return this.orbs.group;
  }

  public get saveState(): ShrineKeysSave {
    return {
      found: [...this.found],
      routesSeen: [...this.routesSeen],
      layout: SHRINE_KEYS.layout,
    };
  }

  public count(region: number): number {
    let count = 0;
    for (const id of this.found) {
      if (Math.floor(id / SHRINE_KEYS.perRegion) === region) count++;
    }
    return count;
  }

  public hasAll(region: number): boolean {
    return this.count(region) >= SHRINE_KEYS.perRegion;
  }

  public nearest(region: number, x: number, z: number): ShrineKey | null {
    let best: ShrineKey | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const key of this.keys) {
      if (key.region !== region || this.found.has(key.id)) continue;
      const distance = (key.x - x) ** 2 + (key.z - z) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = key;
      }
    }
    return best;
  }

  public markRouteSeen(route: KeyRoute): boolean {
    if (this.routesSeen.has(route)) return false;
    this.routesSeen.add(route);
    return true;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.orbs.update(delta, feet);
    const { pickupRadius, skyPickupRadius, bodyHeight, hoverHeight } =
      SHRINE_KEYS;
    for (const [index, key] of this.keys.entries()) {
      if (this.found.has(key.id)) continue;
      const centre = key.y + hoverHeight;
      const nearestBodyY = THREE.MathUtils.clamp(
        centre,
        feet.y,
        feet.y + bodyHeight,
      );
      const reach = Math.hypot(
        feet.x - key.x,
        nearestBodyY - centre,
        feet.z - key.z,
      );
      if (reach >= (key.isSky ? skyPickupRadius : pickupRadius)) continue;
      this.found.add(key.id);
      this.orbs.take(index);
      this.events.emit('collected', { key, count: this.count(key.region) });
    }
  }

  public destroy(): void {
    this.events.destroy();
    this.orbs.destroy();
  }

  private static readKeys(placement: PlacementSet): ShrineKey[] {
    const rows = placement.types[0] ?? new Float32Array();
    const { perRegion } = SHRINE_KEYS;
    const keys: ShrineKey[] = [];
    for (let at = 0; at < rows.length; at += ShrineKeys.FIELDS) {
      const id = at / ShrineKeys.FIELDS;
      const region = rows[at + 3] ?? 0;
      const ground = rows[at + 1] ?? 0;
      const entry: KeyEntry | undefined = SHRINE_KEYS.keys[id];
      const lift = entry?.lift ?? 0;
      const overWater = lift === 0 && ground <= WATER.level;
      const regionName = REGIONS.names[region] ?? '';
      keys.push({
        id,
        region,
        name:
          entry?.name ?? `${regionName} Key ${String((id % perRegion) + 1)}`,
        hint: entry?.hint ?? `Somewhere in the ${regionName} region`,
        memory: entry?.memory ?? '',
        route: entry?.route ?? null,
        routeWords: entry?.routeWords ?? null,
        x: rows[at] ?? 0,
        y: overWater ? ground + SHRINE_KEYS.waterLift : ground + lift,
        z: rows[at + 2] ?? 0,
        isSky: lift > 0,
        pad: entry?.pad ?? null,
      });
    }
    return keys;
  }
}
