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
  zoomed: undefined;
  heatSwitched: boolean;
  marked: undefined;
  missed: 'nothing' | 'full';
}

export interface ScopeZoom {
  readonly start: number; // times the normal view, as is min and max
  readonly min: number;
  readonly max: number;
  readonly bars: number; // steps from min to max, one wheel notch each
  readonly smoothing: number;
}

export interface ScopeConfig {
  readonly zoom: ScopeZoom;
  readonly eyeHeight: number;
  readonly seatDrop: { readonly horse: number; readonly boat: number };
  readonly minPolar: number;
  readonly maxPolar: number;
  readonly coverIn: number;
  readonly coverOut: number;
  readonly range: number;
  readonly rangeEvery: number;
  readonly pickAngle: number;
  readonly toasts: Readonly<Record<ScopeEvents['missed'], string>>;
}
