import type { PostFxParams } from '../Types/postFx';

export const POST_FX = {
  stages: {
    enabled: true,
    bloom: true,
    godRays: true,
    sprint: true,
    toneMapping: true,
    grade: true,
  },
  exposure: 1.75,
  bloom: {
    threshold: 2,
    smoothing: 0.5,
    intensity: 0.075,
    radius: 0.85,
  },
  godRays: {
    blur: true,
    resolutionScale: 0.5,
    sunFog: true,
    density: 0.92,
    decay: 0.95,
    weight: 0.15,
    exposure: 1,
    clampMax: 1,
  },
  sprint: {
    fovBoost: 6,
    smoothing: 3.5 / 60,
    blurRadius: 0.013,
    softness: 0.004,
    innerRest: 0.62,
    innerSprint: 0.38,
    outerRest: 0.98,
    outerSprint: 0.78,
  },
  grade: {
    split: 0.4,
    shadowTintStrength: 0.35,
    highlightTintStrength: 0.2,
    vignette: 0.1,
    exposure: { day: 0.88, golden: 0.98, night: 1.06 },
    saturation: { day: 0.98, golden: 1.02, night: 0.95 },
    contrast: { day: 1, golden: 1.02, night: 1 },
  },
  heat: {
    midtone: { day: 0.3, golden: 0.2, night: 0.045 },
    glow: 0.7,
    patches: 0.22,
    warmUp: 0.25,
  },
} as const satisfies PostFxParams;
