import type { WaterConfig } from '../Types/water';

export const WATER = {
  level: 3,
  seaFloor: -4, // deepest bed; ring depth is normalised from the level down to here
  color: 0x2fa8c6,
  opacity: 0.04,
  colorDeep: 0x2b657f,
  opacityDeep: 0.45,
  colorDepthMax: 3.25, // depth where the deep colour is full; below river centre depth so rivers darken too
  detail: {
    size: 100, // dense patch side; fadeEnd stays under half of it
    segments: 192,
    amplitude: 0.3,
    noiseScale: 0.3,
    speed: 7,
    fadeStart: 36,
    fadeEnd: 48,
    forwardBias: 27, // ahead along the view, capped at fadeStart × 0.75
    forwardBiasSmoothing: 0.06,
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
    updateEvery: 1,
    maxDistance: 320,
    clipBias: 0.1, // below the surface still mirrored, hides gaps at the bank
    maskCells: 64, // water cells per side of the in-view test grid
    viewMargin: 0.3, // added to the horizontal half fov for cells and overscan
    strength: 0.9, // reflectivity at grazing angles
    fresnelPower: 2.5,
    fresnelMin: 0.05, // reflectivity looking straight down
    distortion: 0.018, // screen uv
    shoreFade: 0.35, // depth over which the mirror fades in at the bank
  },
  normals: {
    scale: 0.75, // noise uv per m; low values give big oily blobs
    speed: 1.6,
    strength: 0.4,
  },
  glitter: {
    intensity: 1.1,
    moonIntensity: 0.8,
    softness: 0.04, // dash edge width
    pathLength: 75, // higher makes the path towards the eye shorter
    pathWidth: 60, // at its widest point; higher makes it narrower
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
    regionSize: 32, // square that follows the focus; texel size must stay well under a ripple's reach
    targetSize: 512, // texels per side of the mask and the age field
    waveSpeed: 0.65,
    rippleLife: 1.4,
    sliceAbove: 0.16, // over the surface cut into the mask
    sliceBelow: 0.05, // small, so a stone's wide foot under water draws no ring
    opacity: 0.95,
    color: 0xffffff,
  },
  sea: {
    mapSize: 512, // texels per side of the sea map
    mapSteps: { distance: 64, cliff: 255, room: 4 }, // stored steps per metre or per whole share, as in sea_map.pack
    blendWidth: 0.6, // beach widths over which river shore turns into sea shore
  },
  waterline: {
    color: 0xfbfeff,
    width: 0.01,
    intensity: 2,
    glow: 0,
    wobbleAmplitude: 0.1,
    wobbleFrequency: 2,
    wobbleSpeed: 1.2,
    foamSharpness: 0.6, // 0 soft gradient, 1 crisp band
  },
  spray: {
    maxDrops: 900,
    color: 0xffffff,
    streak: 0.1, // drop length added per m/s, over its width
    gravity: 9,
  },
  underwater: {
    tint: 0x68c3ef,
    darkness: 0.4,
    transition: 0.1, // over which the tint fades in at the surface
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
    cellSize: 3.2,
    shelfDepth: 0.5,
    floeReach: 3.5,
    density: 0.8, // share of cells holding a floe next to the shelf
  },
} as const satisfies WaterConfig;
