import type {
  CalendarPopupConfig,
  CalendarRingConfig,
  MinimapConfig,
} from '../Types/minimap';

const TILE_PIXELS = 640;
const TILES_PER_SIDE = 5;
const PITCH = 256 / 639; // m, the patch spans 256 m over 639 pixel gaps

export const MINIMAP = {
  viewRadius: 80,
  patchSize: 256,
  patchPixels: TILE_PIXELS,
  tilePixels: TILE_PIXELS,
  pitch: PITCH,
  origin: ((TILES_PER_SIDE * TILE_PIXELS) / 2) * PITCH,
  rebake: 24,
  turnRate: 5,
  tickRate: 30,
  boatInset: 5,
  horseInset: 5,
  wolfInset: 12,
  tiles: [
    ['mapTile00', 'mapTile10', 'mapTile20', 'mapTile30', 'mapTile40'],
    ['mapTile01', 'mapTile11', 'mapTile21', 'mapTile31', 'mapTile41'],
    ['mapTile02', 'mapTile12', 'mapTile22', 'mapTile32', 'mapTile42'],
    ['mapTile03', 'mapTile13', 'mapTile23', 'mapTile33', 'mapTile43'],
    ['mapTile04', 'mapTile14', 'mapTile24', 'mapTile34', 'mapTile44'],
  ],
  fogTiles: [
    [null, 'mapFog10', 'mapFog20', 'mapFog30', null],
    ['mapFog01', 'mapFog11', 'mapFog21', 'mapFog31', 'mapFog41'],
    ['mapFog02', 'mapFog12', 'mapFog22', 'mapFog32', 'mapFog42'],
    ['mapFog03', 'mapFog13', 'mapFog23', 'mapFog33', 'mapFog43'],
    [null, 'mapFog14', 'mapFog24', 'mapFog34', null],
  ],
  lockedBorder: { color: '#7fd4e6', width: 1.5, alpha: 0.35, dash: [7, 6] },
  borderShadow: {
    color: 'rgba(20, 12, 4, 0.85)',
    width: 4.5,
    alpha: 1,
    dash: [],
  },
  openBorder: { color: '#ffd35c', width: 2.25, alpha: 0.95, dash: [9, 5.5] },
} as const satisfies MinimapConfig;

export const CALENDAR_RING = {
  centre: 132,
  radius: 114,
  medalAngle: -52,
  medalDistance: 132,
  pipStart: 10,
  pipStep: 5.5,
  pipLift: 1,
  pipRadius: 2.4,
  nightStart: 18,
  nightEnd: 6,
} as const satisfies CalendarRingConfig;

export const CALENDAR_POPUP = {
  seasonColors: {
    spring: '#f2a9c4',
    rain: '#6fd6cc',
    autumn: '#f0964a',
    winter: '#a9d8ff',
  },
  bloodColor: '#e04a3a',
  auroraColor: '#7dffb0',
  moonColor: '#e9e2cf',
  bloodNote:
    'The sky turns red for one night. Stand outside under it to earn the Blood Moon outfit.',
  auroraNote:
    'Emerald light shimmers across the mountain peaks in the sky. Watch it to earn the Aurora outfit.',
  seasonNote:
    '{season} begins. The island changes colour and its creatures change their habits.',
} as const satisfies CalendarPopupConfig;
