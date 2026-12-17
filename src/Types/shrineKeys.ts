export type KeyRoute = 'boat' | 'glide' | 'climb';

export interface KeyEntry {
  readonly name: string;
  readonly hint: string; // where to look, shown under the name while missing
  readonly memory: string;
  readonly route?: KeyRoute;
  readonly routeWords?: string; // lower case, follows a "·" on the objective
}

export interface ShrineKeysConfig {
  readonly perRegion: number;
  readonly pickupRadius: number; // m, from the orb centre to the nearest point of Inyo's body
  readonly bodyHeight: number; // m, Inyo's body as a line from her feet up
  readonly hoverHeight: number; // m, orb centre above ground or water
  readonly waterLift: number; // m added over water so the orbit rings clear the surface
  readonly bob: number; // m
  readonly takeTime: number; // s of the swell and fade on pickup
  readonly orbScale: number;
  readonly sparkles: number; // per key
  readonly farGlowFrom: number; // m, the wide glow shows from this far out
  readonly fogFloor: number; // fog transmittance floor, far keys still glint
  readonly seed: number;
  readonly keys: readonly KeyEntry[]; // by key id, region * perRegion + n
  readonly routeToasts: Readonly<Record<KeyRoute, string>>;
  readonly ringArt: string; // url with {region} and {found}
}

export interface ShrineKeysSave {
  readonly found: readonly number[];
  readonly routesSeen: readonly KeyRoute[];
}

export interface ShrineKey {
  readonly id: number;
  readonly region: number;
  readonly name: string;
  readonly memory: string;
  readonly hint: string;
  readonly route: KeyRoute | null;
  readonly routeWords: string | null;
  readonly x: number;
  readonly y: number; // m, ground or water surface under the orb
  readonly z: number;
}

export interface ShrineKeysEvents {
  collected: { readonly key: ShrineKey; readonly count: number };
}
