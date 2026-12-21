import type * as THREE from 'three';
import type RegionUnlock from '../Game/Systems/RegionUnlock/RegionUnlock';
import type MapRegions from '../Game/UI/Minimap/MapRegions';
import type Calendar from '../Game/World/Seasons/Calendar';
import type ForestCover from '../Game/World/Trees/ForestCover';
import type { MapBorderStyle } from './minimap';
import type { RegionPoint } from './regions';

export type MarkerKind = 'blue' | 'orange' | 'red' | 'food';

export type MapJump = 'system' | 'inventory';

export interface MarkerPin {
  readonly kind: MarkerKind;
  readonly x: number;
  readonly z: number;
}

export interface TrailSave {
  readonly points: readonly number[]; // x, z pairs in m, oldest first
}

export interface TrailConfig {
  readonly maxPoints: number;
  readonly spacing: number; // m Inyo moves before the next point
  readonly saveInterval: number; // s between writes to the save
  readonly precision: number; // decimals a saved coordinate keeps
}

export interface MarkersSave {
  readonly pins: readonly MarkerPin[]; // hand-placed only, the food pin is never saved
}

export interface MarkerLook {
  readonly color: number;
  readonly glow: number;
}

export interface MarkersEvents {
  changed: undefined;
}

export interface MapPoint {
  readonly x: number;
  readonly z: number;
}

export interface MapWaterName extends MapPoint {
  readonly name: string;
  readonly region: number;
  readonly angle: number; // rad, channel axis in world x, z; 0 lies flat
}

export type MapNameKind = 'region' | 'water' | 'place';

export type MapIconKind =
  | 'shrine'
  | 'spring'
  | 'woods'
  | 'boat'
  | 'horse'
  | 'wolf'
  | 'rocksTrial'
  | 'ringTrial'
  | 'hurdleTrial';

export interface MapTrial extends MapPoint {
  readonly kind: Extract<MapIconKind, `${string}Trial`>;
}

export interface MapIconLook {
  readonly color: string;
  readonly label: string;
}

export interface MapRevealConfig {
  readonly ink: number; // s, silhouette fade in
  readonly sweep: number; // s, glow flood
  readonly hold: number; // s
  readonly settle: number; // s
  readonly reach: number; // of the world width the sweep front travels
  readonly terrainShare: number; // of settle by which the terrain is fully in
  readonly glowDelay: number; // of settle before the glow starts draining
}

export interface MapCinematicConfig {
  readonly duration: number; // s
  readonly zoom: number;
}

export interface MainMapConfig {
  readonly mapSize: number; // map mesh units across the world
  readonly heightScale: number; // mesh relief, only shapes the hillshade
  readonly minZoom: number;
  readonly maxZoom: number;
  readonly startZoom: number;
  readonly panBound: number; // of mapSize the centre may move from 0
  readonly damping: number; // pan velocity kept per 60 fps frame
  readonly stopSpeed: number; // map units per frame below which panning stops
  readonly wheelZoom: number; // zoom per wheel delta unit
  readonly keyZoom: number; // zoom per 60 fps frame while + or - is held
  readonly clickSlop: number; // px a press may move and still count as a click
  readonly maxDpr: number;
  readonly clearColor: number;
  readonly cameraHeight: number;
  readonly recentre: number; // s
  readonly cinematic: MapCinematicConfig;
  readonly reveal: MapRevealConfig;
  readonly wake: number; // s, sleeping grey to full colour
  readonly statsInterval: number; // s between clock and region refreshes
  readonly slateInterval: number; // s between coordinate refreshes
  readonly edgePad: number; // px an icon keeps from the screen edge
  readonly pinPad: number; // px a marker pin keeps from the screen edge
  readonly barPad: number; // px extra at the top and bottom bars
  readonly smallNameZoom: number; // water and place names hide past this zoom
  readonly labelGap: number; // px between a name and what it dodges
  readonly labelSlide: number; // px a region title may slide sideways
  readonly iconMargin: number; // px round an icon names keep clear of
  readonly playerClear: number; // px half size names keep clear round Inyo
  readonly streamSpan: number; // m either side of a stream name its tilt is measured over
  readonly maxTilt: number; // degrees
  readonly gridCell: number; // of the world width per blueprint cell
  readonly gridMajor: number; // cells per heavy line
  readonly gridMinPixels: number; // px below which the blueprint grid stops updating
  readonly woodsThreshold: number; // deep forest share the canopy tint starts at
  readonly woodsRamp: number; // deep forest share over which it reaches full
  readonly woodsAlpha: number; // 0 to 255 at full canopy
  readonly woodsColor: readonly [number, number, number];
  readonly trailColor: string;
  readonly trailWidth: number; // px
  readonly trailAlpha: number;
  readonly routeWidth: number;
  readonly routeAlpha: number;
  readonly routeDash: readonly number[];
  readonly lockedBorder: MapBorderStyle;
  readonly borderShadow: MapBorderStyle;
  readonly openBorder: MapBorderStyle;
}

export interface MapTerrainColors {
  readonly water: readonly [number, number, number, number];
  readonly shoreGlow: number;
  readonly land: readonly number[];
  readonly beach: readonly [number, number, number];
  readonly contour: readonly [number, number, number];
  readonly rim: number;
}

export interface MarkersConfig {
  readonly max: number; // hand-placed pins
  readonly pickRadius: number; // m a click removes a pin within
  readonly looks: Readonly<Record<MarkerKind, MarkerLook>>;
  readonly order: readonly MarkerKind[]; // colours a new pin takes, first free wins
}

export interface MinimapRouteConfig {
  readonly width: number;
  readonly dash: readonly number[];
  readonly alpha: number;
  readonly edgeAlpha: number; // past the rim, the line stops at the edge
  readonly inset: number; // px a pin keeps inside the rim
}

export interface MapIconEntry {
  readonly element: HTMLElement;
  readonly kind: MapIconKind | null;
  readonly name: MapNameKind | null;
  readonly reticle: HTMLElement | null;
  readonly label: HTMLElement | null; // shown once the region wakes
  readonly needsWoken: boolean;
  readonly angle: number;
  x: number;
  z: number;
  region: number; // -1 for no region test
  isAwake: boolean | null;
  width: number; // px, 0 until measured with the font in
  height: number;
  tilt: number; // degrees
}

export interface MainMapView {
  readonly position: THREE.Vector3; // Inyo on the island, the way in while inside a shrine
  readonly forward: THREE.Vector3;
  readonly boat: MapPoint | null;
  readonly horse: MapPoint | null; // null while Inyo rides him
  readonly wolf: MapPoint | null;
  readonly region: number;
  readonly hour: number;
}

export interface MainMapSetup {
  readonly renderer: THREE.WebGLRenderer;
  readonly heights: ArrayBuffer;
  readonly regions: MapRegions;
  readonly seeds: readonly RegionPoint[];
  readonly shrines: Float32Array; // x, z per shrine, in region order
  readonly springs: Float32Array | null; // x, z per pad
  readonly cover: ForestCover;
  readonly unlock: RegionUnlock;
  readonly calendar: Calendar;
}

export type MapRevealPhase = 'ink' | 'sweep' | 'hold' | 'settle';

export interface MapReveal {
  readonly region: number;
  phase: MapRevealPhase;
  time: number; // share of the phase
}

export interface MapWake {
  readonly region: number;
  time: number; // share
}

export interface MapTween {
  readonly fromX: number;
  readonly fromZ: number;
  readonly fromZoom: number;
  readonly toX: number;
  readonly toZ: number;
  readonly toZoom: number;
  readonly duration: number; // s
  readonly ease: 'out' | 'inOut';
  time: number; // share
}

export interface MainMapEvents {
  opened: undefined;
  closed: undefined;
  jump: MapJump;
}

export interface MapTerrainUniforms {
  [uniform: string]: THREE.IUniform;
  uMaxHeight: THREE.IUniform<number>;
  uWater: THREE.IUniform<THREE.Color[]>;
  uLand: THREE.IUniform<THREE.Color[]>;
  uContour: THREE.IUniform<THREE.Color>;
  uShoreGlow: THREE.IUniform<THREE.Color>;
  uBeach: THREE.IUniform<THREE.Color>;
  uRim: THREE.IUniform<THREE.Color>;
  uWaterTop: THREE.IUniform<number>;
  uLandTop: THREE.IUniform<number>;
  uRegionIds: THREE.IUniform<THREE.Texture>;
  uWorldHalf: THREE.IUniform<number>;
  uWorldScale: THREE.IUniform<number>;
  uOpen: THREE.IUniform<number[]>;
  uWoken: THREE.IUniform<number[]>;
  uRevealRegion: THREE.IUniform<number>;
  uRevealCentre: THREE.IUniform<THREE.Vector2>;
  uRevealRadius: THREE.IUniform<number>;
  uRevealInk: THREE.IUniform<number>;
  uRevealGlow: THREE.IUniform<number>;
  uRevealTerrain: THREE.IUniform<number>;
}
