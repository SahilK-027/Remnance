import type { AssetId, AssetSource } from '../Types/assets';

export const ASSETS = {
  inyoModel: {
    kind: 'model',
    path: '/assets/models/player/inyo_anim_cmp.glb',
  },
  terrainHeights: {
    kind: 'binary',
    path: '/terrain/heights.bin',
  },
  rock1Model: { kind: 'model', path: '/assets/models/rocks/rock_1_cmp.glb' },
  rock2Model: { kind: 'model', path: '/assets/models/rocks/rock_2_cmp.glb' },
  rock3Model: { kind: 'model', path: '/assets/models/rocks/rock_3_cmp.glb' },
  rock4Model: { kind: 'model', path: '/assets/models/rocks/rock_4_cmp.glb' },
  rock5Model: { kind: 'model', path: '/assets/models/rocks/rock_5_cmp.glb' },
  rockTexture: {
    kind: 'texture',
    path: '/assets/textures/rocks/rock_uv_512.webp',
    colorSpace: 'srgb',
  },
  rockPlacement: { kind: 'binary', path: '/placement/rocks.bin' },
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
