import type * as THREE from 'three';
import type { AssetId } from './assets';
import type { MarkerPin } from './mainMap';
import type { Season } from './seasons';
import type { MinimapMode } from './systemMenu';

export interface MinimapConfig {
  readonly viewRadius: number; // m from Inyo to the rim
  readonly patchSize: number; // m the patch canvas spans
  readonly patchPixels: number; // px per patch side
  readonly tilePixels: number; // px per baked tile side
  readonly pitch: number; // m per baked pixel
  readonly origin: number; // m, x of tile column 0 and -z of tile row 0
  readonly rebake: number; // m Inyo drifts from the patch centre before it moves
  readonly turnRate: number; // 1/s, how fast the map eases toward the camera heading
  readonly tickRate: number; // Hz of transform writes
  readonly boatInset: number; // px inside the rim where the boat drops off
  readonly horseInset: number; // px inside the rim where Horo drops off
  readonly wolfInset: number; // px inside the rim the paw is held at
  readonly tiles: readonly (readonly MapTileId[])[]; // [row][column]
  readonly fogTiles: readonly (readonly (MapFogId | null)[])[]; // [row][column], swirl ink, open ocean clear, null where all clear
  readonly lockedBorder: MapBorderStyle; // between two locked regions
  readonly borderShadow: MapBorderStyle; // under the gold dash
  readonly openBorder: MapBorderStyle; // where either side is open
}

export type MapTileId = Extract<AssetId, `mapTile${string}`>;
export type MapFogId = Extract<AssetId, `mapFog${string}`>;

export interface MapTile {
  readonly id: MapTileId;
  readonly fog: MapFogId | null;
  readonly column: number;
  readonly row: number;
}

export interface MapBorderStyle {
  readonly color: string;
  readonly width: number; // m
  readonly alpha: number;
  readonly dash: readonly number[]; // m, empty for solid
}

export interface MinimapView {
  readonly position: THREE.Vector3; // where Inyo shows on the map
  readonly forward: THREE.Vector3; // camera look direction
  readonly mode: MinimapMode;
  readonly boat: { readonly x: number; readonly z: number } | null;
  readonly horse: { readonly x: number; readonly z: number } | null; // null while Inyo rides him
  readonly wolf: { readonly x: number; readonly z: number } | null; // downed wolf waiting to be tamed
  readonly unlocked: readonly number[]; // open regions
  readonly pins: readonly MarkerPin[];
}

export interface CalendarRingConfig {
  readonly centre: number; // svg units, ring centre in its 264 box
  readonly radius: number; // svg units
  readonly medalAngle: number; // degrees clockwise from noon
  readonly medalDistance: number; // svg units from the centre
  readonly pipStart: number; // degrees past the medal to the first day bead
  readonly pipStep: number; // degrees between day beads
  readonly pipLift: number; // svg units the beads sit past the medal distance
  readonly pipRadius: number; // svg units
  readonly nightStart: number; // h the moon bead takes over
  readonly nightEnd: number; // h the sun bead returns
}

export interface CalendarPopupConfig {
  readonly seasonColors: Readonly<Record<Season, string>>;
  readonly bloodColor: string; // blood moon dot, row icon and disc
  readonly auroraColor: string; // aurora moon dot, row icon and disc
  readonly moonColor: string; // an ordinary full moon
  readonly bloodNote: string;
  readonly auroraNote: string;
  readonly seasonNote: string; // {season} is the coming season's name
}

export type CalendarEntryId = 'blood' | 'aurora' | 'season';

export interface CalendarEntry {
  readonly id: CalendarEntryId;
  readonly icon: string;
  readonly color: string;
  readonly name: string;
  readonly detail: string;
  readonly days: number; // 0 is tonight
  readonly note: string;
  readonly season: number; // season index the day falls in
  readonly day: number; // day in that season, from 0
}

export interface MinimapEvents {
  pressed: undefined;
}
