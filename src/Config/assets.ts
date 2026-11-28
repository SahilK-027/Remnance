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
  pineTreeModel: { kind: 'model', path: '/assets/models/trees/pine_tree.glb' },
  palmTreeModel: { kind: 'model', path: '/assets/models/trees/palm_tree.glb' },
  birchTreeModel: {
    kind: 'model',
    path: '/assets/models/trees/birch_tree.glb',
  },
  appleTreeModel: {
    kind: 'model',
    path: '/assets/models/trees/apple_tree.glb',
  },
  cherryTreeModel: {
    kind: 'model',
    path: '/assets/models/trees/cherry_tree.glb',
  },
  pineTreeLod1Model: {
    kind: 'model',
    path: '/assets/models/trees/pine_tree_lod_01.glb',
  },
  pineTreeLod2Model: {
    kind: 'model',
    path: '/assets/models/trees/pine_tree_lod_02.glb',
  },
  palmTreeLod1Model: {
    kind: 'model',
    path: '/assets/models/trees/palm_tree_lod_01.glb',
  },
  palmTreeLod2Model: {
    kind: 'model',
    path: '/assets/models/trees/palm_tree_lod_02.glb',
  },
  birchTreeLod1Model: {
    kind: 'model',
    path: '/assets/models/trees/birch_tree_lod_01.glb',
  },
  birchTreeLod2Model: {
    kind: 'model',
    path: '/assets/models/trees/birch_tree_lod_02.glb',
  },
  appleTreeLod1Model: {
    kind: 'model',
    path: '/assets/models/trees/apple_tree_lod_01.glb',
  },
  appleTreeLod2Model: {
    kind: 'model',
    path: '/assets/models/trees/apple_tree_lod_02.glb',
  },
  cherryTreeLod1Model: {
    kind: 'model',
    path: '/assets/models/trees/cherry_tree_lod_01.glb',
  },
  cherryTreeLod2Model: {
    kind: 'model',
    path: '/assets/models/trees/cherry_tree_lod_02.glb',
  },
  pineTreeTexture: {
    kind: 'texture',
    path: '/assets/textures/trees/pine_tree_spring_albedo.webp',
    colorSpace: 'srgb',
  },
  palmTreeTexture: {
    kind: 'texture',
    path: '/assets/textures/trees/palm_tree_spring_albedo.webp',
    colorSpace: 'srgb',
  },
  treePlacement: { kind: 'binary', path: '/assets/data/trees_placement.bin' },
  treeClusters: { kind: 'binary', path: '/assets/data/trees_clusters.bin' },
  forestCover: { kind: 'binary', path: '/assets/data/forest_cover.bin' },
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
  'pineTreeModel',
  'palmTreeModel',
  'birchTreeModel',
  'appleTreeModel',
  'cherryTreeModel',
  'pineTreeLod1Model',
  'pineTreeLod2Model',
  'palmTreeLod1Model',
  'palmTreeLod2Model',
  'birchTreeLod1Model',
  'birchTreeLod2Model',
  'appleTreeLod1Model',
  'appleTreeLod2Model',
  'cherryTreeLod1Model',
  'cherryTreeLod2Model',
  'pineTreeTexture',
  'palmTreeTexture',
  'treePlacement',
  'treeClusters',
  'forestCover',
];
