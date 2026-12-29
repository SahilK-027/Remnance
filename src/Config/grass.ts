import type { GrassConfig } from '../Types/grass';

export const GRASS = {
  bladesPerAxis: 501,
  tileSize: 34,
  chunksPerAxis: 12,
  maxBladesPerAxis: 900, // debug density and tile size never build more than this
  fadeRadius: 16, // visible disc around the grass centre, at most tileSize * 0.48
  lodDistance: 12,
  forwardBias: 20, // distance the disc centre sits ahead along the view, at most fadeRadius * 0.6
  forwardBiasSmoothing: 0.6,
  aimBiasScale: 0.6,
  aimBiasTime: 0.35,
  cullMargin: 2.5, // round a chunk that still counts as in view; the tallest blade, bent flat, reaches 1.6
  cullHeight: 40,
  cullRadiusMargin: 0.5, // past the fade radius, where every blade has already shrunk to nothing
  seed: 501,
  blade: {
    widthRatio: 0.4,
    heightRatio: 10,
    heightRandomness: 0.55,
    height: 0.8,
    levels: [0, 0.3, 0.58, 0.82], // height share of each vertex pair, the tip is at 1
    levelWidths: [1, 0.9, 0.7, 0.4],
  },
  tuft: {
    cells: 3, // blades per tuft = cells²
    spread: 0.5,
    heightVariation: 0.3,
    irregular: 0.55, // 0 even grid, 1 very uneven
    bigShare: 0.15,
    fan: 0.6, // 0 lean with the field, 1 splay out from the root
  },
  colors: {
    dark: 0x003f0c,
    light: 0x68820e,
    paintDark: 0x365224,
    paintLight: 0x4b660d,
  },
  season: {
    height: 1.08,
    dry: 0.04,
    tint: 1,
    density: 1,
    tipBleach: 0.4,
    driftRusset: 0, // 0 yellow-green to blue-green drift, 1 russet to olive
  },
  presence: {
    threshold: 0.34,
    softness: 0.08,
  },
  meadow: {
    heightRange: [0.3, 1],
    widthRange: [1.15, 0.8],
    densityRange: [0.92, 1],
    forestShade: 0.9,
    altitude: [9, 30, 0.55], // above water it starts and ends, share it shortens
    slopeShort: 0.5,
    wetLush: 0,
    clump: [0.32, 0.35], // frequency, amount
    edgeShort: 0.5,
    openBoost: 0.5,
    low: [0.5, 4], // share shorter, height above water it fades out at
    tuft: [0.9, 0.38, 0.07, 0.38], // tuft frequency, amount, patch frequency, amount
    lean: 0.3,
    tint: 0.55,
    driftStrength: 0.7,
    edgeBlend: 0.9,
    rootBlend: 0.5,
    rootDarken: 0.9,
  },
  ground: {
    normalStrength: 0.3,
    normalScale: 1,
    rockNoiseScale: 0.021,
  },
  wind: {
    speedScale: 0.3,
    amplitudeMin: 0.6,
    amplitudePerSpeed: 0.4,
    waveTiling: 1,
    waveStrength: -0.5,
    baseTiling: 0.3,
    baseStrength: 1,
  },
  push: {
    radius: 2.6,
    strength: 9,
    velocitySmoothing: 0.2,
  },
  clearings: {
    shrineRadius: 6,
    springRadius: 4.6,
    minHeight: 0.15, // blade height share at the centre
    springPickInterval: 0.5,
  },
  useForestCover: false,
} as const satisfies GrassConfig;
