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
} as const satisfies Record<string, AssetSource>;

export const START_ASSETS: readonly AssetId[] = ['inyoModel', 'terrainHeights'];
