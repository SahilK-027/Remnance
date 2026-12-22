import type * as THREE from 'three';
import type EventEmitter from '../Game/Core/EventEmitter';
import type Input from '../Game/Core/Input';
import type Physics from '../Game/Core/Physics/Physics';
import type Pointer from '../Game/Core/Pointer';
import type HeightField from '../Game/World/Terrain/HeightField';

export type PhotoFilterId =
  | 'none'
  | 'toon'
  | 'manga'
  | 'pencil'
  | 'watercolour'
  | 'oil'
  | 'woodblock'
  | 'paperCut'
  | 'stainedGlass'
  | 'blueprint'
  | 'pixel'
  | 'hologram'
  | 'neon'
  | 'echo'
  | 'halloween'
  | 'golden'
  | 'noir'
  | 'vintage';

export type PhotoFrameId =
  | 'none'
  | 'print'
  | 'cinema'
  | 'paper'
  | 'film'
  | 'stamp'
  | 'panel';

export type PhotoEffectId =
  | 'none'
  | 'petals'
  | 'leaves'
  | 'snow'
  | 'fireflies'
  | 'embers'
  | 'bats'
  | 'bubbles'
  | 'sparkles'
  | 'speed';

export type PhotoStampId = 'none' | 'date' | 'place' | 'details';

export interface PhotoChoice<Id extends string> {
  readonly id: Id;
  readonly label: string;
  readonly swatch: string; // css background
}

export interface PhotoShaderChoice<Id extends string> extends PhotoChoice<Id> {
  readonly shader: number; // matches the kinds in photoLook.frag
}

export interface PhotoFrameChoice extends PhotoShaderChoice<PhotoFrameId> {
  readonly stampSide: number; // of the picture height
  readonly stampBottom: number; // of the picture height
  readonly isStampDark: boolean;
}

export interface PhotoChoices {
  readonly filter: PhotoFilterId;
  readonly frame: PhotoFrameId;
  readonly effect: PhotoEffectId;
  readonly stamp: PhotoStampId;
}

export interface PhotoDials {
  readonly strength: number;
  readonly amount: number; // of the effect
  readonly size: number; // of the effect, times the normal size
  readonly brightness: number;
  readonly contrast: number;
  readonly warmth: number;
  readonly saturation: number;
  readonly vignette: number;
  readonly grain: number;
  readonly blur: number;
  readonly zoom: number; // times the normal view
  readonly tilt: number; // deg
}

export interface PhotoLook extends PhotoChoices, PhotoDials {
  readonly words: string; // the player's own line on the photo
  readonly seed: number; // moves the effect around
}

export type PhotoChoiceName = keyof PhotoChoices;
export type PhotoDial = keyof PhotoDials;
export type PhotoTabId = PhotoChoiceName | 'colour';

export interface PhotoTab {
  readonly id: PhotoTabId;
  readonly label: string;
  readonly icon: string;
  readonly choice: PhotoChoiceName | null;
  readonly dials: readonly PhotoDial[];
}

export interface PhotoDialRange {
  readonly name: PhotoDial;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly unit: 'percent' | 'signed' | 'times' | 'degrees';
}

export interface PhotoCameraConfig {
  readonly minDistance: number;
  readonly maxDistance: number;
  readonly minPolar: number;
  readonly maxPolar: number;
  readonly maxPan: number;
  readonly subjectReach: { readonly near: number; readonly far: number };
  readonly panSpeed: number;
  readonly damping: number;
  readonly groundClearance: number;
  readonly rideHeight: number;
  readonly echoGap: number;
}

export interface PhotoFocusConfig {
  readonly keep: number;
  readonly radius: number;
}

export interface PhotoDetailConfig {
  readonly lines: number;
  readonly blurSamples: number;
  readonly glowSamples: number;
}

export interface PhotoPreviewConfig {
  readonly columns: number;
  readonly width: number;
  readonly amount: number;
  readonly size: number;
}

export interface PhotoCaptureConfig {
  readonly longEdge: number;
  readonly quality: number;
  readonly thumbEdge: number;
  readonly thumbQuality: number;
}

export interface PhotoText {
  readonly saved: string;
  readonly full: string;
  readonly failed: string;
}

export interface PhotoConfig {
  readonly filters: readonly PhotoShaderChoice<PhotoFilterId>[];
  readonly frames: readonly PhotoFrameChoice[];
  readonly effects: readonly PhotoShaderChoice<PhotoEffectId>[];
  readonly stamps: readonly PhotoChoice<PhotoStampId>[];
  readonly tabs: readonly PhotoTab[];
  readonly cameraDials: readonly PhotoDial[];
  readonly dials: readonly PhotoDialRange[];
  readonly look: PhotoLook;
  readonly camera: PhotoCameraConfig;
  readonly focus: PhotoFocusConfig;
  readonly capture: PhotoCaptureConfig;
  readonly detail: Readonly<Record<PhotoDetail, PhotoDetailConfig>>;
  readonly previews: PhotoPreviewConfig;
  readonly frameTime: number;
  readonly blurSettleTime: number;
  readonly settleTime: number;
  readonly albumLimit: number;
  readonly printTime: number;
  readonly wordLimit: number;
  readonly cinemaAspect: number;
  readonly text: PhotoText;
}

export interface PhotoSpot {
  readonly feet: THREE.Vector3;
  readonly heading: number;
  readonly heightField: HeightField | null;
  readonly floor: number; // the camera stays above it, -Infinity outdoors
}

export interface PhotoLens {
  readonly focusDistance: number;
  readonly ground: number; // height under the focus, from the camera
  readonly echoStep: number; // to the right in the picture, negative to the left
}

export interface PhotoCameraSetup {
  readonly camera: THREE.PerspectiveCamera;
  readonly input: Input;
  readonly pointer: Pointer;
  readonly physics: Physics;
}

export interface PhotoFrame {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
}

export type PhotoDetail = 'full' | 'moving' | 'preview';

export type PhotoPreviewName = Exclude<PhotoChoiceName, 'stamp'>;

export interface PhotoSheetLayout {
  readonly columns: number;
  readonly width: number; // px of the drawing
  readonly height: number;
}

export interface PhotoSheet extends PhotoSheetLayout {
  readonly name: PhotoPreviewName;
  readonly canvas: HTMLCanvasElement;
}

export interface PhotoStage {
  readonly canvas: HTMLCanvasElement;
  readonly maxSize: number; // px, the largest side the GPU can draw
  readonly frame: () => PhotoFrame;
  readonly resize: (dpr: number) => void;
  readonly draw: (delta: number, detail: PhotoDetail) => void;
  readonly drawLook: () => void; // the look alone, over the last drawn world
  readonly drawSheet: (
    looks: readonly PhotoLook[],
    layout: PhotoSheetLayout,
  ) => void;
}

export interface PhotoSetup extends PhotoCameraSetup {
  readonly stage: PhotoStage;
}

export interface PhotoCaption {
  readonly place: string;
  readonly when: string;
  readonly takenAt: number; // ms epoch
}

export interface PhotoRecord extends PhotoCaption {
  readonly words?: string; // missing in photos taken before words existed
  readonly thumb: Blob;
}

export interface StoredPhoto extends PhotoRecord {
  readonly id: number;
}

export interface AlbumPhoto extends PhotoCaption {
  readonly id: number;
  readonly words: string;
  readonly thumbUrl: string;
}

export interface AlbumEvents {
  changed: undefined;
}

export interface PhotoModeEvents {
  previewed: PhotoSheet;
  opened: undefined;
  closed: undefined;
}

export interface PhotoViewEvents {
  previews: PhotoPreviewName | null;
  look: PhotoLook;
  shutter: undefined;
  reset: undefined;
  closed: undefined;
  album: undefined;
}

export interface PhotoSounds {
  readonly mode: EventEmitter<PhotoModeEvents>;
  readonly view: EventEmitter<PhotoViewEvents>;
}
