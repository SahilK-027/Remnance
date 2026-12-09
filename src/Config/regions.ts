import type { RegionNagConfig, RegionsConfig } from '../Types/regions';

export const REGIONS: RegionsConfig = {
  version: 1,
  names: ['Blue', 'Red', 'Green'],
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
    height: 2.2, // m, model scaled to this
    sink: 0.12, // m into the ground so bases don't float on bumps
    waterClamp: 0.5, // m below the water level a base over water rides
    minLength: 0.75, // m, shorter segments get no fence
    scatter: {
      activeRadius: 150, // m
      unloadMargin: 20, // m, unloads past sqrt(activeRadius² + unloadMargin²)
      minMove: 2, // m before the next pass
    },
  },
  wall: {
    top: 160, // m, above any peak or glide line
    bottom: -15, // m, below the deepest seabed
    color: 0x31b3ff,
    colorHot: 0x2977c2, // where energy concentrates: pulses, contact, surges
    fadeNear: 6, // m, full brightness within this of Inyo
    fadeFar: 45, // m, invisible past this
    gridScale: 0.75, // m per hex cell
    scrollSpeed: 0.6,
    waterSink: 3, // m below the water level the lattice is fully gone above
    colliderHalfThickness: 0.35, // m
    colliderOverlap: 0.3, // m added to each half length so neighbours leave no seam
    minColliderLength: 0.5, // m
    hitSlots: 3,
    hitLife: 1.1, // s a hit ripple lasts
    windowMargin: 12, // m past fadeFar a segment stays in the drawn window
    minMove: 2, // m before the window is rebuilt
    renderOrder: 6,
    mirrorStrength: 0.33, // share of the glow the water reflection shows
    mirrorHeight: 12, // m above the water the reflected glow fades out by
  },
};

export const REGION_NAG = {
  waiting:
    'The {region} region is waiting. Use the terminal in your latest shrine to open it on the map.',
  last: 'The last veil is waiting. Use the terminal in your latest shrine to lift it.',
  hold: 6.5,
} as const satisfies RegionNagConfig;
