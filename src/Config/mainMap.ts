import type {
  ExplorationConfig,
  MainMapConfig,
  MapIconKind,
  MapIconLook,
  MapPoint,
  MapTerrainColors,
  MapTrial,
  MapWaterName,
  MarkersConfig,
  MinimapRouteConfig,
  TrailConfig,
} from '../Types/mainMap';
import { FLOATING_ROCKS } from './floatingRocks';
import { HORSE } from './horse';
import { HURDLE_TRIAL } from './hurdleTrial';
import { RING_TRIAL } from './ringTrial';
import { YUTA_CAMP } from './yuta';

export const MAIN_MAP = {
  mapSize: 200,
  heightScale: 0.32,
  minZoom: 0.07,
  maxZoom: 0.4, // half height about 410 m: the whole island across
  startZoom: 0.3,
  panBound: 0.48,
  damping: 0.92,
  stopSpeed: 0.01,
  wheelZoom: 0.0003,
  keyZoom: 0.01,
  clickSlop: 5,
  maxDpr: 1.5,
  clearColor: 0x032d37,
  cameraHeight: 800,
  recentre: 0.8,
  cinematic: { duration: 1.2, zoom: 0.42 },
  reveal: {
    ink: 0.9,
    sweep: 2.4,
    hold: 0.2,
    settle: 1.7,
    reach: 0.85,
    terrainShare: 0.6,
    glowDelay: 0.1,
  },
  wake: 1.6,
  statsInterval: 1,
  slateInterval: 0.25,
  edgePad: 10,
  pinPad: 50,
  barPad: 44,
  smallNameZoom: 0.34,
  labelGap: 6,
  labelSlide: 26,
  iconMargin: 4,
  playerClear: 24,
  streamSpan: 10,
  maxTilt: 60,
  gridCell: 0.1,
  gridMajor: 5,
  gridMinPixels: 6,
  woodsThreshold: 0.25,
  woodsRamp: 0.35,
  woodsAlpha: 105,
  woodsColor: [40, 118, 58],
  trailColor: '#04ff9f',
  trailWidth: 2,
  trailAlpha: 0.7,
  routeWidth: 3,
  routeAlpha: 0.7,
  routeDash: [10, 5],
  lockedBorder: { color: '#7fd4e6', width: 1.5, alpha: 0.4, dash: [8, 7] },
  borderShadow: {
    color: 'rgba(20, 12, 4, 0.85)',
    width: 5,
    alpha: 1,
    dash: [],
  },
  openBorder: { color: '#ffd35c', width: 2.5, alpha: 0.95, dash: [10, 6] },
} as const satisfies MainMapConfig;

export const MAP_TERRAIN_COLORS = {
  water: [0x2d7480, 0x348089, 0x55989f, 0x63a2a8],
  shoreGlow: 0x4d9ca8,
  land: [
    0.42, 0.29, 0.15, 0.52, 0.38, 0.21, 0.61, 0.47, 0.28, 0.69, 0.56, 0.36,
    0.75, 0.64, 0.45, 0.8, 0.71, 0.53, 0.84, 0.76, 0.61, 0.87, 0.8, 0.66, 0.91,
    0.85, 0.72,
  ], // rgb per band, warm parchment from dark tan to cream
  beach: [0.74, 0.62, 0.42],
  contour: [0.2, 0.13, 0.06],
  rim: 0x86e7ff,
} as const satisfies MapTerrainColors;

export const MAP_GRID = {
  size: 10, // map units per heavy cell
  subdivisions: 10,
  majorWidth: 0.9, // px
  minorWidth: 0.8, // px
  color: 0x86c4b9,
  majorOpacity: 0.3,
  minorOpacity: 0.15,
  span: 10.5, // of mapSize the grid plane covers
  lift: 3, // map units above the terrain
} as const;

export const MAP_BLUEPRINT = {
  minor: [1, 190 / 255, 90 / 255, 0.06], // rgba, screen blended
  major: [1, 206 / 255, 120 / 255, 0.12],
} as const;

export const MAP_ICONS = {
  shrine: { color: '', label: '' },
  spring: { color: '#f4dca0', label: 'Spring' },
  woods: { color: '#9be15d', label: 'Deep woods' },
  boat: { color: '#e8dcc0', label: 'Boat' },
  horse: { color: '#e8dcc0', label: HORSE.name },
  wolf: { color: '#f4dca0', label: 'Downed wolf' },
  rocksTrial: { color: '#ffd35c', label: 'Floating rocks' },
  ringTrial: { color: '#ffd35c', label: 'Ring trial' },
  hurdleTrial: { color: '#ffd35c', label: 'Hurdle trial' },
  yutaCamp: { color: '#ffd35c', label: "Yuta's home" },
} as const satisfies Record<MapIconKind, MapIconLook>;

export const MAP_TRIALS: readonly MapTrial[] = [
  {
    kind: 'rocksTrial',
    x: FLOATING_ROCKS.sites[0].x,
    z: FLOATING_ROCKS.sites[0].z,
  },
  { kind: 'ringTrial', x: RING_TRIAL.launch.x, z: RING_TRIAL.launch.z },
  { kind: 'hurdleTrial', x: HURDLE_TRIAL.start.x, z: HURDLE_TRIAL.start.z },
  { kind: 'yutaCamp', x: YUTA_CAMP.at.x, z: YUTA_CAMP.at.z },
]; // where each one starts, shown as soon as its region opens

export const MAP_NAMES = {
  regionTitles: ['Blue Region', 'Red Region', 'Green Region'],
  titlePush: 1.3, // region titles sit this far out along the seed direction, clear of the shrine
  water: [
    { name: 'Stillwater Lake', region: 0, x: -172, z: 311, angle: 0 },
    { name: 'Silverthread', region: 0, x: -40, z: 173, angle: 0.83 },
    { name: 'Lantern Run', region: 0, x: 163, z: 312, angle: 1.51 },
    { name: 'Whisperbrook', region: 1, x: -224, z: 68, angle: 0 },
    { name: 'Dusk Pools', region: 1, x: -320, z: 119, angle: 0 },
    { name: 'Ashwater', region: 1, x: -200, z: -202, angle: -0.61 },
    { name: 'Cinder Creek', region: 1, x: -56, z: -212, angle: 1.21 },
    { name: 'Fern Pools', region: 2, x: 89, z: -236, angle: 0 },
    { name: 'Mossrun', region: 2, x: 226, z: -231, angle: -1.47 },
    { name: 'Greystone Mere', region: 2, x: 293, z: -15, angle: 0 },
    { name: 'Old Ford', region: 0, x: 175, z: 128, angle: 1.09 },
  ] satisfies MapWaterName[],
  places: [
    { name: 'Hare Meadow', region: 0, x: -39, z: 55 },
    { name: 'Rabbit Glen', region: 2, x: 178, z: -18 },
    { name: 'Batwing Hollow', region: 0, x: 100, z: 334 },
    { name: 'Emberwing Roost', region: 1, x: -125, z: -351 },
    { name: 'Keening Woods', region: 2, x: 182, z: 26 },
  ], // first rabbit meadow and bat roost of a region
} as const;

export const DEEP_WOODS: readonly MapPoint[] = [
  { x: -190, z: -306 },
  { x: 150, z: -94 },
  { x: 370, z: -30 },
  { x: -410, z: 38 },
  { x: 26, z: 254 },
  { x: 326, z: 246 },
  { x: -290, z: 286 },
  { x: 10, z: 346 },
]; // a cell near the middle of each deep forest patch of 120 cells or more

export const TRAIL = {
  maxPoints: 10000,
  spacing: 2,
  saveInterval: 30,
  precision: 1,
} as const satisfies TrailConfig;

export const EXPLORATION = {
  rings: [3, 8, 14, 19, 25, 31],
  reach: 20, // an area counts from this far outside it, so shore areas that are mostly water count from the beach
} as const satisfies ExplorationConfig;

export const MARKERS = {
  max: 3,
  pickRadius: 5,
  full: 'No markers left. Remove one first.',
  fullHold: 3,
  looks: {
    blue: { color: 0x7adcfd, glow: 0x2989a9 },
    orange: { color: 0xffa857, glow: 0xffaa66 },
    red: { color: 0xf77c91, glow: 0xb03c50 },
    food: { color: 0x9fe08a, glow: 0x4f9a46 },
  },
  order: ['blue', 'orange', 'red'],
} as const satisfies MarkersConfig;

export const MINIMAP_ROUTES = {
  width: 2,
  dash: [4, 3],
  alpha: 0.8,
  edgeAlpha: 0.6,
  inset: 5,
} as const satisfies MinimapRouteConfig;
