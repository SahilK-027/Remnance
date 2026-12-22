import type { LandingDustConfig } from '../Types/dust';

export const LANDING_DUST = {
  enabled: true,
  maxPuffs: 96,
  ringPool: 3,
  ringSegments: 16,
  ringLift: 0.03,
  fallbackColor: 0xc8b896,
  dustLighten: 0.12, // fine dust reads a touch lighter than its ground
  ringLighten: 0.3, // ring, crown and wisps are the bright crest of the burst
  litMul: 1.12, // cel highlight band over the albedo
  shadeMul: 0.8, // cel body band over the albedo
  grassSuppress: 0.4, // puff count share grass holds down
  grassShrink: 0.2,
  grassLift: 0.08, // m, puffs on full grass start this high, over the blades Inyo pushes aside
  turf: 0.5, // grass cover past which no ring, wisps or billow
  drag: 4, // 1/s, travel is about speed / drag
  rise: 0.4,
  puffSpawnRadius: 0.2,
  landCarry: 0.3,
  puffCount: { min: 4, max: 10 },
  puffSpeed: { min: 0.9, max: 2.8 },
  puffSize: { min: 0.26, max: 0.8 },
  puffLife: { min: 0.4, max: 0.75 },
  ringMinStrength: 0.35, // plain jumps get no ground ring
  ringDiameter: { min: 0.9, max: 2 },
  ringDuration: { min: 0.35, max: 0.55 },
  wispMinStrength: 0.45, // only hard landings fling wisps
  wispCount: { min: 1, max: 3 },
  billowMinStrength: 0.55,
  clumpMinStrength: 0.3, // stronger bursts gather puffs into 2 or 3 clumps
  clumpSpread: 0.45,
  crownPool: 4,
  crownSegments: 64,
  crownStartRadius: 0.2,
  crownRadius: { min: 0.45, max: 1.3 },
  crownHeight: { min: 0.1, max: 0.32 },
  crownDuration: { min: 0.35, max: 0.6 },
  crownLumpsPerMeter: 9, // lumps around the crown per metre of radius
  jumpLandStrength: 0.12,
  jumpLandStrengthMoving: 0.18,
  kick: {
    puffs: { min: 1, max: 3 },
    speed: { min: 0.8, max: 2.2 },
    size: { min: 0.3, max: 0.6 },
    life: { min: 0.45, max: 0.8 },
    spread: 0.7,
    amounts: {
      sand: 1,
      grass: 0.1,
      dirt: 0.2,
      mud: 0.08,
      rock: 0.35,
      snow: 1,
      water: 1,
      wood: 0.2,
      shrine_stone: 0.2,
    }, // share of the puffs that rise; dirt and mud lie under trees, where grass grows too
    colors: {
      sand: 0xc8b99a,
      grass: 0x868a6a,
      dirt: 0xa8957a,
      mud: 0x7d6c58,
      rock: 0xa5a29b,
      snow: 0xf2f6fb,
      water: 0xc8b99a,
      wood: 0xc8b896,
      shrine_stone: 0xc8b896,
    }, // fixed, as reading the real ground colour each stride stalls the frame
  },
  minAirTime: 0.25,
  fallSpeed: { min: 6, max: 18 },
  fallStrengthMin: 0.35,
  glideLandStrength: 0.3,
  burstGap: 0.4,
  waterMargin: 0.05, // m, feet below water level + this splash instead
} as const satisfies LandingDustConfig;
