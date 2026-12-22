import type * as THREE from 'three';
import type { AssetId } from './assets';
import type { MarkerPin } from './mainMap';
import type { Season } from './seasons';
import type { MinimapMode } from './systemMenu';

export interface MinimapConfig {
  readonly viewRadius: number; // m from Inyo to the rim
  readonly patchSize: number;
  readonly patchPixels: number;
  readonly tilePixels: number; // px per baked tile side
  readonly pitch: number;
  readonly origin: number; // m, x of tile column 0 and -z of tile row 0
  readonly rebake: number;
  readonly turnRate: number;
  readonly tickRate: number;
  readonly boatInset: number; // px inside the rim where the boat drops off
  readonly horseInset: number; // px inside the rim where Horo drops off
  readonly wolfInset: number; // px inside the rim the paw is held at
  readonly tiles: readonly (readonly MapTileId[])[]; // [row][column]
  readonly fogTiles: readonly (readonly (MapFogId | null)[])[]; // [row][column], swirl ink, open ocean clear, null where all clear
  readonly lockedBorder: MapBorderStyle;
  readonly borderShadow: MapBorderStyle;
  readonly openBorder: MapBorderStyle;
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
  readonly width: number;
  readonly alpha: number;
  readonly dash: readonly number[];
}

export interface MinimapView {
  readonly position: THREE.Vector3;
  readonly forward: THREE.Vector3;
  readonly mode: MinimapMode;
  readonly boat: { readonly x: number; readonly z: number } | null;
  readonly horse: { readonly x: number; readonly z: number } | null; // null while Inyo rides him
  readonly wolf: { readonly x: number; readonly z: number } | null;
  readonly unlocked: readonly number[];
  readonly pins: readonly MarkerPin[];
}

export interface CalendarRingConfig {
  readonly centre: number; // svg units, ring centre in its 264 box
  readonly radius: number; // svg units
  readonly nightStart: number;
  readonly nightEnd: number;
}

export interface CalendarRingEvents {
  pressed: undefined;
}

export interface CalendarPopupConfig {
  readonly seasonColors: Readonly<Record<Season, string>>;
  readonly bloodColor: string;
  readonly auroraColor: string;
  readonly moonColor: string;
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
  readonly season: number;
  readonly day: number;
}

export interface MinimapEvents {
  pressed: undefined;
}
