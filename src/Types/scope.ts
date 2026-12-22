import type Input from '../Game/Core/Input';
import type Pointer from '../Game/Core/Pointer';
import type Player from '../Game/Entities/Player/Player';
import type Markers from '../Game/Systems/Markers/Markers';
import type World from '../Game/World/World';

export type ScopeViewer = Pick<
  Player,
  | 'root'
  | 'hearts'
  | 'goldHearts'
  | 'isControlLocked'
  | 'isGrounded'
  | 'isBowOut'
  | 'isCarried'
  | 'isSwimming'
  | 'isGliding'
  | 'isDowned'
>;

export interface ScopeSetup {
  readonly input: Input;
  readonly pointer: Pointer;
  readonly player: ScopeViewer;
  readonly world: Pick<World, 'sightPoint' | 'heightField'>;
  readonly markers: Markers;
}

export interface ScopeEvents {
  opened: undefined;
  closed: undefined;
  zoomed: undefined; // the zoom moved to another bar
  heatSwitched: boolean; // the heat view went on or off
  marked: undefined; // a pin was placed or taken away
  missed: 'nothing' | 'full'; // no land under the reticle, or no pin left
}

export interface ScopeZoom {
  readonly start: number; // times the normal view, as is min and max
  readonly min: number;
  readonly max: number;
  readonly bars: number; // steps from min to max, one wheel notch each
  readonly smoothing: number; // share of the gap closed per 60 Hz frame
}

export interface ScopeConfig {
  readonly zoom: ScopeZoom;
  readonly eyeHeight: number; // m above the feet
  readonly seatDrop: { readonly horse: number; readonly boat: number }; // m her eyes sit lower than standing
  readonly minPolar: number; // rad, looking down
  readonly maxPolar: number; // rad, looking up
  readonly coverIn: number; // s to black, both ways in and out
  readonly coverOut: number; // s back from black
  readonly range: number; // m the farthest spot a pin lands on
  readonly rangeEvery: number; // s between distance readings
  readonly pickAngle: number; // rad round the reticle that still picks a pin, at 1x
  readonly toasts: Readonly<Record<ScopeEvents['missed'], string>>;
}
