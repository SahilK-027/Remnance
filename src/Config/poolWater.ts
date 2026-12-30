import type { PoolWaterConfig } from '../Types/poolWater';

export const POOL_WATER = {
  slope: 0.5, // m the shore rings see the bed drop per m from a wall
  rings: {
    bend: 0.07, // how far noise bends them, a pool's straight walls need more than a lake's bank
    noiseScale: 5, // × the lakes, so they bend and break within a few metres
    breakup: [0.46, 0.68], // noise where a line starts to show and where it is full
    corner: 1.4, // m over which they round a corner
    hallReach: 0.075, // normalised depth where they stop in a shrine, two lines wide
  },
  steps: { base: 1.3, perDepth: 1.1 }, // times a lake step's size, more per m of depth so it shows past her body
  wakeFrom: 0.55, // m of water over her soles where she parts it instead of splashing with each step
  paw: {
    size: 0.3,
    splash: { crown: 0.6, drops: 0.35, life: 0.5 },
    ring: {
      delay: 0.1,
      radius: 0.1,
      speed: 0.55,
      width: 0.02,
      life: 1,
      arc: 2.1,
    },
  }, // Kiro and Shio
  depthColumn: 7, // m over which ring depth is normalised, the same as the lakes
  ruins: {
    outline: { x: -238.5, z: -258.5, radius: 2.55 },
    solids: [{ x: -238.5, z: -258.5, radius: 0.5 }],
    texel: 0.1,
    level: 6.72,
    brim: 2.75,
    nearWithin: 60,
  },
  halls: {
    blue: {
      outline: { x: 0, z: -26.5, halfX: 16.1, halfZ: 11.5 },
      solids: [
        { x: 0, z: -33, halfX: 6.35, halfZ: 4.95 },
        { x: 0, z: -24, halfX: 2.6, halfZ: 4 },
        { x: 0, z: -17.5, halfX: 2.95, halfZ: 2.5 },
        { x: -7.8, z: -15.5, halfX: 1.3, halfZ: 0.46 },
        { x: 7.8, z: -15.5, halfX: 1.3, halfZ: 0.46 },
      ],
      texel: 0.25,
    },
  }, // hall coordinates
  surface: {
    segments: [32, 8], // round and across
    waveHeight: 0.02,
    deepAt: 0.9, // m where the deep colour is full
    mirrorFade: 0.08,
    ice: [1.2, 0.12, 0.3, 0.4],
  },
  hallLight: 0xc4d8dd, // on foam and rings inside a shrine
} as const satisfies PoolWaterConfig;
