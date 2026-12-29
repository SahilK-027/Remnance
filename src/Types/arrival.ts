import type Camera from '../Game/Core/Camera';
import type Player from '../Game/Entities/Player/Player';
import type Boat from '../Game/Systems/Boat/Boat';

export type ArrivalPhase =
  | 'waiting'
  | 'sailing'
  | 'landing'
  | 'ashore'
  | 'done';

type ShotPoint = readonly [number, number, number];

export interface ArrivalShot {
  readonly until: number; // after the boat ride starts
  readonly anchor: 'boat' | 'beach'; // what the camera place is measured from
  readonly pose: readonly [ShotPoint, ShotPoint]; // east, up from the water, south; first and last frame
  readonly look: readonly [ShotPoint, ShotPoint]; // the same, always from the boat
}

export interface ArrivalConfig {
  readonly stand: { readonly x: number; readonly z: number };
  readonly route: readonly (readonly [number, number])[];
  readonly duration: number;
  readonly slowing: number;
  readonly rest: number;
  readonly catchUp: number;
  readonly fade: {
    readonly out: number;
    readonly hold: number;
    readonly in: number;
  };
  readonly shots: readonly ArrivalShot[];
}

export interface ArrivalSetup {
  readonly boat: Boat;
  readonly player: Player;
  readonly camera: Camera;
}

export interface ArrivalEvents {
  ashore: undefined; // the screen is black and she stands on the beach
  finished: undefined;
}
