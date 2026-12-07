import type { LandingDustConfig } from '../Types/dust';

export const LANDING_DUST = {
  enabled: true,
  maxPuffs: 96, // shared puff and wisp ring buffer
  ringPool: 3,
  ringSegments: 16, // grid cells per side of a draped ground ring
  ringLift: 0.03, // m above the ground
  fallbackColor: 0xc8b896, // shrine floor, or the probe saw no ground
  dustLighten: 0.12, // fine dust reads a touch lighter than its ground
  ringLighten: 0.3, // ring, crown and wisps are the bright crest of the burst
  litMul: 1.12, // cel highlight band over the albedo
  shadeMul: 0.8, // cel body band over the albedo
  grassSuppress: 0.4, // puff count share grass holds down
  grassShrink: 0.2, // puff size share grass holds down
  grassLift: 0.08, // m, puffs on full grass start this high, over the blades Inyo pushes aside
  turf: 0.5, // grass cover past which no ring, wisps or billow
  drag: 4, // 1/s, travel is about speed / drag
  rise: 0.4, // m/s², buoyant lift
  puffSpawnRadius: 0.2, // m
  landCarry: 0.3, // share of ground speed the dust slides along with
  puffCount: { min: 4, max: 10 },
  puffSpeed: { min: 0.9, max: 2.8 }, // m/s
  puffSize: { min: 0.26, max: 0.8 }, // m
  puffLife: { min: 0.4, max: 0.75 }, // s
  ringMinStrength: 0.35, // plain jumps get no ground ring
  ringDiameter: { min: 0.9, max: 2 }, // m
  ringDuration: { min: 0.35, max: 0.55 }, // s
  wispMinStrength: 0.45, // only hard landings fling wisps
  wispCount: { min: 1, max: 3 },
  billowMinStrength: 0.55,
  clumpMinStrength: 0.3, // stronger bursts gather puffs into 2 or 3 clumps
  clumpSpread: 0.45, // rad, puff spread inside a clump
  crownPool: 4,
  crownSegments: 64,
  crownStartRadius: 0.2, // m
  crownRadius: { min: 0.45, max: 1.3 }, // m
  crownHeight: { min: 0.1, max: 0.32 }, // m
  crownDuration: { min: 0.35, max: 0.6 }, // s
  crownLumpsPerMeter: 9, // lumps around the crown per metre of radius
  landDelayInPlace: 1.3, // s from jump start to the clip's feet-down frame
  landDelayMoving: 0.55, // s
  jumpLandStrength: 0.12,
  jumpLandStrengthMoving: 0.18,
  minAirTime: 0.25, // s
  fallSpeed: { min: 6, max: 18 }, // m/s peak downward speed mapped to strength 0..1
  fallStrengthMin: 0.35,
  glideLandStrength: 0.3,
  burstGap: 0.4, // s, a clip landing skips if a real landing just puffed
  waterMargin: 0.05, // m, feet below water level + this splash instead
} as const satisfies LandingDustConfig;
