import type { GrassConfig } from '../Types/grass';

export const GRASS = {
  bladesPerAxis: 501,
  tileSize: 34, // m, blade tile wrapped around the grass centre
  chunksPerAxis: 12,
  maxBladesPerAxis: 900, // debug density and tile size never build more than this
  fadeRadius: 16, // m, visible disc around the grass centre, at most tileSize * 0.48
  lodDistance: 12, // m from the camera, chunks past it draw the 5 vertex blade
  forwardBias: 20, // m the disc centre sits ahead along the view, at most fadeRadius * 0.6
  forwardBiasSmoothing: 0.6, // share of the new bias taken per 60 fps frame
  aimBiasScale: 0.6,
  aimBiasTime: 0.35, // s, bias easing time while aiming the bow
  cullMargin: 6, // m added to chunk boxes for lean, wind, push and height
  cullHeight: 40, // m above and below Inyo a chunk box spans
  cullRadiusMargin: 2.5, // m added to the disc for chunk culling
  seed: 501,
  blade: {
    widthRatio: 0.4, // of the blade spacing
    heightRatio: 10, // of the blade spacing
    heightRandomness: 0.55,
    height: 0.8,
    levels: [0, 0.3, 0.58, 0.82], // height share of each vertex pair, the tip is at 1
    levelWidths: [1, 0.9, 0.7, 0.4],
  },
  tuft: {
    cells: 3, // blades per tuft = cells²
    spread: 0.5, // radius as a share of the tuft block
    heightVariation: 0.3,
    irregular: 0.55, // 0 even grid, 1 very uneven
    bigShare: 0.15,
    fan: 0.6, // 0 lean with the field, 1 splay out from the root
  },
  colors: {
    dark: 0x003f0c,
    light: 0x68820e,
    paintDark: 0x395624, // ground paint the roots and disc edge blend into
    paintLight: 0x4d690d,
  },
  season: {
    height: 1.08,
    dry: 0.04, // share of blades that are dry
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
    altitude: [9, 30, 0.55], // m above water it starts and ends, share it shortens
    slopeShort: 0.5,
    wetLush: 0,
    clump: [0.32, 0.35], // frequency, amount
    edgeShort: 0.5,
    openBoost: 0.5,
    low: [0.5, 4], // share shorter, m above water it fades out
    tuft: [0.9, 0.38, 0.07, 0.38], // tuft frequency, amount, patch frequency, amount
    lean: 0.3,
    tint: 0.55,
    driftStrength: 0.7,
    edgeBlend: 0.9,
    rootBlend: 0.5, // blade share over which the root rises into the blade colour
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
    radius: 2.6, // m
    strength: 9,
    velocitySmoothing: 0.2, // share of the new speed taken per 60 fps frame
  },
  clearings: {
    shrineRadius: 6, // m
    springRadius: 4.6, // m
    minHeight: 0.15, // blade height share at the centre
    springPickInterval: 0.5, // s
  },
  useForestCover: false,
} as const satisfies GrassConfig;
