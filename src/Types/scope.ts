import type * as THREE from 'three';
import type Input from '../Game/Core/Input';
import type Pointer from '../Game/Core/Pointer';
import type Player from '../Game/Entities/Player/Player';
import type DepthProbe from '../Game/PostFx/DepthProbe';
import type Markers from '../Game/Systems/Markers/Markers';
import type World from '../Game/World/World';
import type { ForageItem } from './forage';

export type ScopeViewer = Pick<
  Player,
  | 'root'
  | 'hearts'
  | 'goldHearts'
  | 'isControlLocked'
  | 'isGrounded'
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
  readonly probe: Pick<DepthProbe, 'ask'>;
}

export interface ScopeLook {
  readonly name: string;
  readonly lift: number; // from its feet up to its middle
  readonly radius: number;
}

export type SeeSubject = (
  look: ScopeLook,
  feet: THREE.Vector3Like,
  body: THREE.Object3D | null, // null for one drawn as part of a batch
) => void;

export interface ScopeSource {
  forEachSubject(see: SeeSubject): void;
}

export interface ScopeSubject {
  readonly name: string;
  readonly middle: THREE.Vector3;
  readonly radius: number;
  readonly body: THREE.Object3D | null;
}

export type ScopeSubjectId =
  | 'rabbit'
  | 'heron'
  | 'duck'
  | 'stag'
  | 'doe'
  | 'fawn'
  | 'koi'
  | 'bat'
  | 'wolf'
  | 'bonkie'
  | 'crab'
  | 'turtle'
  | 'beehive'
  | 'bee'
  | 'butterfly'
  | 'firefly'
  | 'vayu'
  | 'sora'
  | 'kage'
  | 'mavi'
  | 'reva'
  | 'shio'
  | 'kiro'
  | 'horo'
  | 'kuma'
  | 'yuta'
  | 'chest'
  | 'boat'
  | 'spring';

export interface ScopeSpotting {
  readonly angle: number;
  readonly minSize: number;
  readonly hold: number;
  readonly tries: number;
  readonly points: number;
  readonly slack: number;
  readonly batchSlack: number;
  readonly seenShare: number;
  readonly heldShare: number;
}

export interface ScopeFrameBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface ScopeFrameConfig {
  readonly samples: number;
  readonly pad: number;
  readonly minSize: number;
  readonly corner: number;
  readonly labelGap: number;
  readonly startScale: number;
  readonly easing: number;
  readonly area: Readonly<ScopeFrameBox>;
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
  readonly spotting: ScopeSpotting;
  readonly lens: { readonly width: number; readonly height: number };
  readonly frame: ScopeFrameConfig;
  readonly subjects: Readonly<Record<ScopeSubjectId, ScopeLook>>;
  readonly food: Readonly<Record<ForageItem, Omit<ScopeLook, 'name'>>>;
  readonly toasts: Readonly<Record<ScopeEvents['missed'], string>>;
}
