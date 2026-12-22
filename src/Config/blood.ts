import type { BloodConfig } from '../Types/blood';

export const BLOOD = {
  maxPools: 8,
  drips: {
    count: 64,
    size: { min: 0.09, max: 0.22 },
    spacing: { min: 0.5, max: 2.2 },
    scatter: 0.35,
    pairChance: 0.25,
    linger: 50,
    fade: 6,
    growTime: 0.5,
    lift: 0.02,
  },
  poolSegments: 16, // grid cells per side of a draped pool
  poolPad: 1.7, // quad size over pool size, leaves room for a downhill tongue
  poolLift: 0.03, // m above the ground
  ground: { growTime: 3, dryTime: 60, linger: 25, fade: 4 }, // s
  flow: { stretch: 1.6, fingers: 0.45, flowTime: 9, wobble: 1 }, // flowTime in s
  rabbit: { size: 0.75, growTime: 2.2, linger: 25, fade: 3 }, // size in m across, times in s
  heron: { size: 0.85, growTime: 2.5, linger: 25, fade: 3 },
  pronghorn: { size: 1.4, growTime: 3, linger: 40, fade: 4 },
  wolf: { size: 1.65, growTime: 5 }, // lingers and fades like ground blood
  spray: {
    maxParticles: 256,
    color: 0x6a0a0f,
    drops: 18,
    through: 0.25, // share that carries on along the arrow
    up: 0.45,
    spread: 0.55,
    speed: { min: 1.4, max: 3.8 }, // m/s
    gravity: 9.8, // m/s²
    drag: 0.6, // 1/s
    dropLife: 1.2, // s
    dropSize: { min: 0.012, max: 0.03 }, // m
    mist: 3,
    mistSpeed: 0.7, // m/s
    mistDrag: 5, // 1/s
    mistSink: 0, // m/s²
    mistLife: 0.4, // s
    mistSize: 0.1, // m
    mistGrow: 2.6,
    mistAlpha: 0.4,
  },
  wound: {
    waterDepth: 0.4, // m above the water level that still counts as a hit in water
    count: 14,
    color: 0xb3202a,
    speed: 0.9, // m/s
    life: 0.9, // s
    size: 0.45,
  },
} as const satisfies BloodConfig;
