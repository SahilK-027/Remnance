import type { TreesConfig } from '../Types/trees';

export const TREES = {
  types: [
    { model: 'pineTreeModel', texture: 'pineTreeTexture', leafEmitter: false },
    { model: 'palmTreeModel', texture: 'palmTreeTexture', leafEmitter: false },
    { model: 'birchTreeModel', texture: null, leafEmitter: true },
    { model: 'appleTreeModel', texture: null, leafEmitter: true },
    { model: 'cherryTreeModel', texture: null, leafEmitter: true },
  ],
  streaming: {
    activeRadius: 240, // m, clusters load when their centre is this close
    unloadMargin: 20, // m, unloads past sqrt(activeRadius² + unloadMargin²)
    minMove: 0.5, // m before the next pass
    cellSize: 250, // m, half the widest reveal radius at altitude
  },
  leafAlphaTest: 0.4, // for leaf cards whose model sets none
} as const satisfies TreesConfig;
