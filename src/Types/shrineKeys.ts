export type KeyRoute = 'boat' | 'glide' | 'climb' | 'sky';

export interface KeyEntry {
  readonly name: string;
  readonly hint: string;
  readonly route?: KeyRoute;
  readonly routeWords?: string; // lower case, follows a "·" on the objective
  readonly pad?: readonly [number, number, number]; // m, x, top y, z of the launching spring pad
  readonly lift?: number;
}

export interface ShrineKeysConfig {
  readonly perRegion: number;
  readonly layout: number;
  readonly legacyIds: readonly number[];
  readonly legacyPerRegion: number;
  readonly pickupRadius: number;
  readonly skyPickupRadius: number;
  readonly bodyHeight: number;
  readonly hoverHeight: number;
  readonly waterLift: number; // m added over water so the orbit rings clear the surface
  readonly bob: number;
  readonly takeTime: number;
  readonly orbScale: number;
  readonly sparkles: number;
  readonly farGlowFrom: number;
  readonly fogFloor: number;
  readonly seed: number;
  readonly keys: readonly KeyEntry[];
  readonly routeToasts: Readonly<Record<KeyRoute, string>>;
  readonly skyNoGlider: string;
  readonly ringArt: string; // url with {region} and {found}
}

export interface ShrineKeysSave {
  readonly found: readonly number[];
  readonly routesSeen: readonly KeyRoute[];
  readonly layout?: number; // absent on saves from the five-key layout
}

export interface ShrineKey {
  readonly id: number;
  readonly region: number;
  readonly name: string;
  readonly hint: string;
  readonly route: KeyRoute | null;
  readonly routeWords: string | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly isSky: boolean;
  readonly pad: readonly [number, number, number] | null;
}

export interface ShrineKeysEvents {
  collected: { readonly key: ShrineKey; readonly count: number };
}
