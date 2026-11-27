import type { AssetId, AssetSource } from '../Types/assets';

export const ASSETS = {
  inyoModel: {
    kind: 'model',
    path: '/assets/models/player/inyo.glb',
  },
  terrainHeights: {
    kind: 'binary',
    path: '/assets/data/terrain_heights.bin',
  },
  rock1Model: { kind: 'model', path: '/assets/models/rocks/rock_01.glb' },
  rock2Model: { kind: 'model', path: '/assets/models/rocks/rock_02.glb' },
  rock3Model: { kind: 'model', path: '/assets/models/rocks/rock_03.glb' },
  rock4Model: { kind: 'model', path: '/assets/models/rocks/rock_04.glb' },
  rock5Model: { kind: 'model', path: '/assets/models/rocks/rock_05.glb' },
  rockTexture: {
    kind: 'texture',
    path: '/assets/textures/rocks/rock_albedo.webp',
    colorSpace: 'srgb',
  },
  rockPlacement: { kind: 'binary', path: '/assets/data/rocks_placement.bin' },
} as const satisfies Record<string, AssetSource>;

export const START_ASSETS: readonly AssetId[] = [
  'inyoModel',
  'terrainHeights',
  'rock1Model',
  'rock2Model',
  'rock3Model',
  'rock4Model',
  'rock5Model',
  'rockTexture',
  'rockPlacement',
];
