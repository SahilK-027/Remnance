import type * as THREE from 'three';
import type Camera from '../Game/Core/Camera';
import type Player from '../Game/Entities/Player/Player';
import type Boat from '../Game/Systems/Boat/Boat';
import type { FaceName } from './player';

export type ArrivalPhase =
  | 'waiting'
  | 'sailing'
  | 'landing'
  | 'ashore'
  | 'done';

export type StoryPine = readonly [x: number, z: number, size: number];

export type ShotPoint = readonly [number, number, number];

// deck turns with the boat: her left, up from the water, ahead
// boat and beach do not turn: east, up from the water, south
export type ShotAnchor = 'deck' | 'boat' | 'beach';

export interface ArrivalKey {
  readonly at: number; // after the boat ride starts
  readonly anchor: ShotAnchor; // what the camera place is measured from
  readonly pose: ShotPoint;
  readonly look: ShotPoint; // always from the boat, in the axes of the anchor
}

export interface ArrivalTake {
  readonly until: number;
  readonly keys: readonly ArrivalKey[]; // one move without a stop
}

export interface ArrivalConfig {
  readonly camera: { readonly x: number; readonly z: number };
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
  readonly map: {
    readonly lookDown: readonly [from: number, to: number];
    readonly lookUp: readonly [from: number, to: number];
    readonly lower: readonly [from: number, to: number];
    readonly gone: number;
  };
  readonly faces: readonly {
    readonly until: number;
    readonly face: FaceName;
  }[]; // calm after the last
  readonly sway: {
    readonly move: number;
    readonly turn: number;
    readonly rate: number;
  };
  readonly takes: readonly ArrivalTake[];
}

export interface ArrivalSetup {
  readonly boat: Boat;
  readonly player: Player;
  readonly camera: Camera;
  readonly mapPicture: THREE.Texture;
}

export interface ArrivalEvents {
  ashore: undefined; // the screen is black and she stands on the beach
  finished: undefined;
}
