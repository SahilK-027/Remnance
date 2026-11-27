import type { TreesConfig } from '../Types/trees';

export const TREES = {
  types: [
    {
      models: ['pineTreeModel', 'pineTreeLod1Model', 'pineTreeLod2Model'],
      texture: 'pineTreeTexture',
      leafEmitter: false,
    },
    {
      models: ['palmTreeModel', 'palmTreeLod1Model', 'palmTreeLod2Model'],
      texture: 'palmTreeTexture',
      leafEmitter: false,
    },
    {
      models: ['birchTreeModel', 'birchTreeLod1Model', 'birchTreeLod2Model'],
      texture: null,
      leafEmitter: true,
    },
    {
      models: ['appleTreeModel', 'appleTreeLod1Model', 'appleTreeLod2Model'],
      texture: null,
      leafEmitter: true,
    },
    {
      models: ['cherryTreeModel', 'cherryTreeLod1Model', 'cherryTreeLod2Model'],
      texture: null,
      leafEmitter: true,
    },
  ],
  streaming: {
    radiusGround: 240, // m, clusters load when their centre is this close
    radiusPeak: 500, // m, load radius once Inyo is high up
    revealHeight: [3, 18], // m of Inyo's height where the radius starts and stops growing
    radiusStep: 20, // m, radius snaps to this and moves only after a full step of change
    unloadMargin: 20, // m, unloads past sqrt(radius² + unloadMargin²)
    minMove: 0.5, // m before the next pass
    cellSize: 250, // m, half the peak radius
  },
  levels: {
    near: 90, // m, full detail inside
    far: 180, // m, far detail outside, mid detail between
    hysteresis: 12, // m past a boundary before a cluster switches back
    cullMargin: 8, // m a visible cluster's sphere grows by, so camera bob can't flicker it
  },
  leafAlphaTest: 0.4, // for leaf cards whose model sets none
} as const satisfies TreesConfig;
