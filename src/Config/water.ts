import type { WaterConfig } from '../Types/water';

export const WATER = {
  level: 3, // m
  seaFloor: -4, // m, deepest bed; ring depth is normalised from the level down to here
  color: 0x2fa8c6, // shore
  opacity: 0.04,
  colorDeep: 0x2b657f,
  opacityDeep: 0.45,
  colorDepthMax: 3.25, // m of depth where the deep colour is full; below river centre depth so rivers darken too
  detail: {
    size: 100, // m, dense patch side; fadeEnd stays under half of it
    segments: 192,
    amplitude: 0.3, // m
    noiseScale: 0.3, // noise uv per m
    speed: 7,
    fadeStart: 36, // m from the patch centre
    fadeEnd: 48, // m
    forwardBias: 27, // m ahead along the view, capped at fadeStart × 0.75
    forwardBiasSmoothing: 0.06, // share per frame at 60 fps
  },
  surface: {
    ratio: 0, // 0 hides the streaks
    scale: 0.2, // noise uv per m
    speed: 2,
    threshold: 0.7, // noise value the band sits on
    width: 0.01, // band half width in noise units
    opacity: 0.8,
    color: 0xc0f2ff,
  },
  reflection: {
    enabled: true,
    scale: 0.25, // share of the drawing buffer per axis; ripples hide the blur
    minCssScale: 0.35, // floor as a share of css size, so pixel ratio 1 stays usable
    samples: 4, // msaa; silhouettes shimmer without it
    updateEvery: 1, // frames between redraws
    maxDistance: 320, // m, no redraw when no water lies closer inside the view
    clipBias: 0.1, // m below the surface still mirrored, hides gaps at the bank
    maskCells: 64, // water cells per side of the in-view test grid
    viewMargin: 0.3, // rad added to the horizontal half fov for cells and overscan
    strength: 0.9, // reflectivity at grazing angles
    fresnelPower: 2.5,
    fresnelMin: 0.05, // reflectivity looking straight down
    distortion: 0.018, // screen uv
    shoreFade: 0.35, // m of depth over which the mirror fades in at the bank
  },
  normals: {
    scale: 0.75, // noise uv per m; low values give big oily blobs
    speed: 1.6,
    strength: 0.4,
  },
  glitter: {
    intensity: 1.1,
    moonIntensity: 0.8,
    threshold: 0.975, // cos of the path half width (about 13°)
    softness: 0.04, // dash edge width
    sheen: 0.3, // soft shimmer where the path meets the far shore
    sunColor: 0xfff3d2,
    moonColor: 0xdce8ff,
    riseStart: 0.02, // sun or moon height where glitter starts
    riseEnd: 0.2,
  },
  ripples: {
    ratio: 0.88,
    noiseScale1: 30,
    noiseScale2: 50,
    noiseSpeed1: 0.5,
    noiseSpeed2: 0.3,
    noiseMix1: 0.6,
    noiseMix2: 0.4,
    noiseDepthInfluence: 0.015, // of the normalised depth; higher zigzags the rings
    frequency: 32,
    innerEdge: 0.07,
    outerEdge: 0.26,
    breakupMin: 0.34,
    breakupMax: 0.75,
    depthFade: 0.03,
    opacity: 1.8,
    shoreMaskThreshold: 0.16, // normalised depth where rings stop
    discardThreshold: 0.45,
    contactPart: 0.3, // contact age inside which shore rings fade out
    contactLag: 0.014, // how far a ring bends offshore around an object
  },
  toonRipples: {
    regionSize: 32, // m, square that follows the focus; texel size must stay well under a ripple's reach
    targetSize: 512, // texels per side of the mask and the age field
    waveSpeed: 0.65, // m/s the wavefront travels
    rippleLife: 1.4, // s until an emitted ripple is dead
    sliceBand: 0.4, // m above and below the surface cut into the mask
    contactOffset: 0.03, // age units, 1 = waveSpeed × rippleLife from the outline
    contactWidth: 0.04, // age units, widest stroke
    contactTravel: 0.16, // age units a stroke laps out before it is gone
    contactSpeed: 0.45, // laps per s
    contactBreak: 0.38, // noise cut; higher gives longer gaps
    ringCount: 1.5, // fleck rows over a ripple's life
    speed: 0.25, // fleck drift
    ringWidth: 0.14, // share of one row cycle
    breakupThreshold: 0.55, // noise cut; higher gives fewer flecks
    breakupScale: 1.5,
    fleckOpacity: 0.6, // relative to the contact strokes
    opacity: 0.8,
    color: 0xffffff,
  },
  waterline: {
    color: 0xfbfeff,
    width: 0.01, // m
    intensity: 2,
    glow: 0, // m of soft band past the width
    wobbleAmplitude: 0.1, // m
    wobbleFrequency: 2, // per m
    wobbleSpeed: 1.2,
    foamSharpness: 0.6, // 0 soft gradient, 1 crisp band
  },
  spray: {
    maxDrops: 420,
    color: 0xe6f7ff,
    opacity: 0.85,
    count: { min: 22, range: 14 }, // drops of a burst at strength 1
    outward: { min: 0.3, range: 1.5 }, // m/s
    upward: { min: 1, range: 2.8 }, // m/s
    size: { min: 0.008, range: 0.02 }, // m, drop radius
    streak: 0.35, // drop length added per m/s, over its width
    spread: 0.12, // m from the middle the drops leave the water
    gravity: 9, // m/s²
  },
  underwater: {
    tint: 0x68c3ef,
    darkness: 0.4,
    transition: 0.1, // m over which the tint fades in at the surface
    veil: { opacity: 0.35, ease: 10, renderOrder: 1000 },
    nightLight: 0.12, // veil brightness at the darkest night, as a share of midday
  },
  splashes: {
    noiseFrequency: 0.4,
    timeFrequency: 1,
    edgeAttenuationLow: 0,
    edgeAttenuationHigh: 0.3,
    thickness: 0.1,
  },
  ice: {
    color: 0xf3f9ff,
    rimColor: 0x7fb4dd, // edge band reads as slab thickness
    rimWidth: 0.12, // cell edge units; the camera facing side draws about 2.4×
    mottle: 0.18,
    cellSize: 3.2, // m per floe
    shelfDepth: 0.5, // m of water the shore shelf covers
    floeReach: 3.5, // m of depth where the last floes thin out
    density: 0.8, // share of cells holding a floe next to the shelf
  },
} as const satisfies WaterConfig;
