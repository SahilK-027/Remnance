import type { VillagesConfig } from '../Types/villages';

export const VILLAGES = {
  sites: [
    {
      id: 'river',
      name: 'Lanternford',
      kind: 'Abandoned village',
      region: 0,
      x: 152,
      z: 192,
      middle: 10,
      model: 'riverVillageModel',
      visit: [0, 2.5],
      houses: [
        { x: -9.6, z: -10, halfX: 5.5, halfZ: 3.7, door: [-8.3, -4.8] },
        { x: -1.5, z: 11, halfX: 3.8, halfZ: 3.1, door: [-0.8, 6.6] },
        { x: 5, z: -9, halfX: 3.5, halfZ: 2.8, door: [4.8, -5] },
        { x: 18, z: -6.5, radius: 3.5, door: [18, -1.8] },
        { x: 35.6, z: -12, halfX: 3.5, halfZ: 4.1, door: [30.8, -12.8] },
        { x: -33.2, z: -22.9, radius: 4.7, door: [-27.5, -21.7] },
      ],
    },
    {
      id: 'ruins',
      name: "Keepers' Rest",
      kind: 'Old ruins',
      region: 1,
      x: -236,
      z: -268,
      middle: -10,
      model: 'ruinsVillageModel',
      visit: [-10, 20],
      houses: [],
    },
    {
      id: 'beach',
      name: 'Driftwood Cove',
      kind: 'Abandoned village',
      region: 2,
      x: 312,
      z: -256,
      middle: 18,
      model: 'beachVillageModel',
      visit: [21, 1],
      houses: [
        { x: 17.35, z: 11.5, halfX: 3.75, halfZ: 3.8, door: [22.4, 12.3] },
        { x: 14.4, z: -9, radius: 4.95, door: [16.6, -3.3] },
        { x: 9.5, z: 2, halfX: 2.8, halfZ: 3.8, door: [13.5, 1.8] },
        { x: 23.3, z: -9.7, halfX: 3.5, halfZ: 4.6, door: [24.1, -15.4] },
      ],
    },
  ], // in the order their floor maps are packed
  textures: {
    plaster: { texture: 'villagePlaster' },
    stone: { texture: 'villageStone' },
    shingle: { texture: 'villageShingle' },
    thatch: { texture: 'villageThatch' },
    boards: { texture: 'villageBoards' },
    drift: { texture: 'villageDrift' },
    painted: { texture: 'villagePainted' },
    band: { texture: 'villageBand' },
    fabric: { texture: 'villageFabric' },
    sand: { texture: 'sandAlbedo' },
    old: { texture: 'villageOld' },
    ashlar: { texture: 'villageAshlar' },
    flute: { texture: 'villageFlute' },
    carve: { texture: 'villageCarve' },
    ivy: { texture: 'villageIvy', isCutOut: true },
    bits: { texture: 'villageBits', isCutOut: true },
    worn: { texture: 'villageWorn', isCutOut: true },
    net: { texture: 'villageNet', isCutOut: true },
    scraps: { texture: 'villageScraps', isCutOut: true },
    broken: { texture: 'villageBroken', isCutOut: true },
  }, // by material name in the models, "paint" has vertex colours only
  green: {
    spring: { tint: [1, 1, 1], gold: 0, frost: 0 },
    rain: { tint: [0.68, 0.86, 0.68], gold: 0, frost: 0 },
    autumn: { tint: [1, 1, 1], gold: 0.92, frost: 0 },
    winter: { tint: [1, 1, 1], gold: 0, frost: 0.66 },
  }, // ivy, grass and moss through the year
  greenStain: 0.3, // share of that change for green stain on stone and wood
  crystal: {
    prism: [
      [0.42, 0.3, 1],
      [0.12, 0.45, 1],
      [0.2, 0.82, 0.5],
      [1, 0.8, 0.28],
      [1, 0.48, 0.22],
      [1, 0.3, 0.36],
      [0.95, 0.3, 0.8],
    ],
    gem: {
      size: 0.85,
      spin: 0.15,
      spread: [0.25, 0.55, 0.2],
      facet: 0.12,
      sheen: 0.1,
      flow: 0.05,
      edge: [0.06, 0.25],
      rim: [0.1, 0.8, 0.9],
      streaks: {
        slant: [9, 13, 7],
        share: 0.45,
        gold: [1, 0.6, 0.32],
        strength: 0.6,
      },
    },
    ribbons: [
      {
        turns: 1.25,
        from: -0.45,
        to: 0.02,
        start: 0.4,
        width: 0.03,
        spin: 0.3,
      },
      {
        turns: 1.15,
        from: -0.06,
        to: 0.41,
        start: 3.4,
        width: 0.026,
        spin: 0.22,
      },
    ],
    ribbon: {
      radius: 0.365,
      color: [0.02, 0.42, 0.25],
      rainbow: 0.85,
      opacity: 0.85,
      rise: 0.015,
    },
    specks: {
      count: 9,
      radius: [0.32, 0.37],
      height: 0.42,
      size: [0.011, 0.017],
      color: [0.75, 0.95, 1],
      rainbow: 0.3,
      spin: 0.12,
      rise: 0.05,
      glint: {
        reach: 6.5,
        waist: 0.09,
        rate: [1.8, 3],
        sharpness: 8,
        glow: 1.5,
      },
    },
    halo: {
      outline: { halfWidth: 0.18, top: 0.42, bottom: -0.47, belt: 0.15 },
      reach: 0.5,
      strength: 0.34,
      breath: 0.2,
      rate: 0.8,
    }, // night only
    stone: {
      materials: ['ashlar', 'flute', 'carve'],
      color: [0.08, 0.85, 0.72],
      rainbow: 0.45,
      reach: 2.4,
      strength: 1.1,
    }, // its light on the stone around it, night only
  }, // in the ruins' lantern, colours are linear, rainbow is the share of prism over them
  mill: {
    wind: { light: 5, strong: 7.4 },
    rock: { angle: 0.07, rate: 0.45, fullAt: 5 },
    push: { from: 0.8, to: 1.4, speed: 0.32, jerkRate: 1.6, least: 0.35 },
    hold: { from: 1.2, to: 2.6 },
    rest: { from: 10, to: 22 },
    shudder: { angle: 0.012, rate: 11 },
    shiver: { angle: 0.006, rate: 7 },
    spring: { stiffness: 3, damping: 1.7 },
    creak: { push: 0.6, slip: 1 },
  }, // the sails give up to a quarter turn, jam and slip back, never a full circle
  floors: { cells: 192, cell: 0.5 },
  shownWithin: 280,
  insideWithin: 75, // furniture is drawn only this near
  alphaTest: 0.5,
  wheelTurn: 0.35, // radians per second, the mill wheel
  arch: { x: 194, z: 206, yaw: Math.PI / 4, halfWidth: 2.6, reach: 3.5 }, // the middle arch of the bridge, the only one the boat fits under
  title: { within: 40, leaveAt: 65 },
} as const satisfies VillagesConfig;
