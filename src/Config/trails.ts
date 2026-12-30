import type {
  SandPrintsConfig,
  SnowCoverConfig,
  SnowMoundsConfig,
} from '../Types/trails';

export const SAND_PRINTS = {
  enabled: true,
  patchSize: 36,
  segments: 96, // silhouette only, print rims come from fragment normals
  trailResolution: 2048, // 0.0176 m per texel, a boot spans about 20
  lift: 0.015, // polygon offset does the real depth work
  footprintLength: 0.17,
  footprintWidth: 0.075,
  footOffset: 0.12,
  stepDistance: 0.72,
  footprintDepth: 0.045,
  rimHeight: 0.018,
  rimWidth: 0.35,
  rimStrength: 0.4, // rim amplitude over the pressed interior
  normalStrength: 1.2,
  printDarken: 0.88,
  maxFootprints: 900,
  fadeDuration: 35,
  fadeTickInterval: 0.5, // s per full fade sweep
  maxHeightAboveWater: 2.5,
} as const satisfies SandPrintsConfig;

export const SNOW_MOUNDS = {
  size: 512, // texels per side of the height file
  heightSteps: 120, // stored steps per metre, as in snow_mounds.pack
  steepest: 0.2, // steeper slopes than this barely get darker
  strength: 1.5, // how strongly the light sees them; the ground keeps its shape
  reach: [45, 110],
} as const satisfies SnowMoundsConfig;

export const SNOW_COVER = {
  patchSize: 72,
  segments: 128,
  trailResolution: 2048, // 0.035 m per texel
  maxSlope: 0.4, // rise over run past which snow slides off
  baseThickness: 0.15,
  noiseScale: 0.14, // 1/m, dune field, about 7 m mounds
  noiseAmplitude: 0.45,
  coverageScale: 0.012, // 1/m, smaller means larger snow fields
  coverageThreshold: 0.52, // higher means rarer, more clustered snow
  color: 0xffffff,
  emissiveLift: 0.04, // keeps Lambert snow white under the blue fill; 0.1 glows at night
  sparkle: 1.4,
  textureTiling: 0.3,
  textureNormalStrength: 0.8,
  textureAoStrength: 0.5,
  fadeSpeed: 0.5,
  forwardBias: 20, // distance the patch sits ahead along the view, capped at 60% of half the patch
  forwardBiasEase: 0.06, // per 60 Hz frame
  maxHeight: 0.12, // about boot height so dunes never swallow the legs
  geometryPrintMix: 0.3, // share of print depth moved into vertices, the rest is shading
  footprintLength: 0.085,
  footprintWidth: 0.042,
  footOffset: 0.07,
  stepDistance: 0.72,
  footprintDepth: 0.11,
  rimHeight: 0.03,
  rimWidth: 0.3,
  rimStrength: 0.45,
  normalStrength: 1.3,
  bumpStrength: 0, // dune normal shading, 0 skips its four taps
  trailDarkness: 0.82,
  trailTint: 0xdde5ee,
  maxFootprints: 1200,
  fadeDuration: 25,
  fadeTickInterval: 0.5,
  minPrintOpacity: 0.2, // snow fade below which nothing prints
  minPrintAboveWater: 0.3,
} as const satisfies SnowCoverConfig;
