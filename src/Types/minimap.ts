import type * as THREE from 'three';
import type { AssetId } from './assets';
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
  readonly wolfInset: number; // px inside the rim the paw is held at
  readonly tiles: readonly (readonly MapTileId[])[]; // [row][column]
}

export type MapTileId = Extract<AssetId, `mapTile${string}`>;

export interface MapTile {
  readonly id: MapTileId;
  readonly column: number;
  readonly row: number;
}

export interface MinimapView {
  readonly position: THREE.Vector3; // where Inyo shows on the map
  readonly forward: THREE.Vector3; // camera look direction
  readonly mode: MinimapMode;
  readonly boat: { readonly x: number; readonly z: number } | null;
  readonly wolf: { readonly x: number; readonly z: number } | null; // downed wolf waiting to be tamed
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
