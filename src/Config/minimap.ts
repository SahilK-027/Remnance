import type { CalendarRingConfig, MinimapConfig } from '../Types/minimap';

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
  wolfInset: 12,
  tiles: [
    ['mapTile00', 'mapTile10', 'mapTile20', 'mapTile30', 'mapTile40'],
    ['mapTile01', 'mapTile11', 'mapTile21', 'mapTile31', 'mapTile41'],
    ['mapTile02', 'mapTile12', 'mapTile22', 'mapTile32', 'mapTile42'],
    ['mapTile03', 'mapTile13', 'mapTile23', 'mapTile33', 'mapTile43'],
    ['mapTile04', 'mapTile14', 'mapTile24', 'mapTile34', 'mapTile44'],
  ],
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
