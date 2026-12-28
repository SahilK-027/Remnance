import type { RegionNagConfig, RegionsConfig } from '../Types/regions';

export const REGIONS: RegionsConfig = {
  version: 1,
  names: ['Blue', 'Red', 'Green'], // the shrines go by these
  titles: ['Stillwater Vale', 'Akane Hills', 'Moss Woods'],
  outerPair: 254, // segment pair index of the world-edge ring, never unlocked
  mixedPair: 255, // segment pair index of a junction stub that joins two pairs
  unlock: {
    pinned: true, // every player gets the same seed, start and order
    seed: 20261231,
    startRegion: 0,
    order: [0, 1, 2], // must follow the adjacency graph, checked on use
    openRegions: [0, 1, 2], // shrines whose trial is built; the rest stay sealed while pinned
  },
  shrineColors: [0x7adcfd, 0xf7746e, 0x8ef77e], // per region, tints the light wall once past the start region
  fences: {
    height: 2.2,
    sink: 0.12, // m into the ground so bases don't float on bumps
    waterClamp: 0.5, // m below the water level a base over water rides
    minLength: 0.75,
    scatter: {
      activeRadius: 150,
      unloadMargin: 20,
      minMove: 2,
    },
  },
  wall: {
    top: 160,
    bottom: -15,
    color: 0x31b3ff,
    colorHot: 0x2977c2, // where energy concentrates: pulses, contact, surges
    fadeNear: 6,
    fadeFar: 45,
    gridScale: 0.75,
    scrollSpeed: 0.6,
    waterSink: 3, // m below the water level the lattice is fully gone above
    colliderHalfThickness: 0.35,
    colliderOverlap: 0.3, // m added to each half length so neighbours leave no seam
    minColliderLength: 0.5,
    hitSlots: 3,
    hitLife: 1.1,
    windowMargin: 12,
    minMove: 2,
    renderOrder: 6,
    mirrorStrength: 0.33,
    mirrorHeight: 12,
    notice: 1.2, // how far ahead of Inyo a locked land counts as reached
    noticeRiding: 2.4,
  },
};

export const REGION_NAG = {
  waiting: 'Redo the shrine trial and activate it to open {region}.',
  last: 'Redo the last shrine trial and activate it to finish.',
  hold: 6.5,
} as const satisfies RegionNagConfig;
