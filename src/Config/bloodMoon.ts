import type { BloodMoonConfig } from '../Types/celestial';

export const BLOOD_MOON = {
  atmosphere: {
    skyColor: 0x14060f,
    horizonColor: 0x3a1c2c,
    fogColor: 0x3f0710,
    cloudsColor: 0x6f1728,
    keyLightColor: 0xb090a8,
    fillLightColor: 0x2a2048,
    backLightColor: 0x6a4468,
    keyLightIntensity: 1.3,
    fillLightIntensity: 0.28,
    backLightIntensity: 0.7,
    environmentIntensity: 0.15,
    fogScatterDensity: 0.08,
    fogExtinctionDensity: 0.18,
    fogScatterFalloff: 0.14,
    fogExtinctionFalloff: 0.14,
    fogStartDistance: 7,
    fogInscatterStrength: 0,
    fogCeiling: 275,
    fogCeilingFade: 200,
    mistColor: 0x1a0f1c,
  },
  moon: {
    color: 0xe03a30, // tints the disc texture
    glowColor: 0xff5a4a,
    glowSize: 40,
    glowIntensity: 0.9,
  },
  clouds: {
    coverage: 0.35, // share of the season's cover kept, so the moon shows through
  },
  water: {
    glitterColor: 0xff7a5e, // moon path on water, warm but not neon
    glitterIntensity: 0.45, // share of the normal moon glitter
    reflection: 0.45, // share of the normal mirror strength, so the red sky reads as water, not oil
  },
} as const satisfies BloodMoonConfig;
