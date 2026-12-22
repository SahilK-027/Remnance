import type { AirTintConfig, WindLinesConfig } from '../Types/windLines';

export const WIND_LINES = {
  minSpeed: 0.5, // no gusts below this
  fullSpeed: 1.5, // full gust chance at and above this
  stormSpeed: 7.5, // sustained speed that switches to storm gusts
  interval: { min: 2600, max: 6500 }, // ms between gusts at about speed 3.5
  poolSize: 5,
  poolSizeStorm: 8,
  strands: { min: 1, max: 3 }, // ribbons per gust, scaled by wind speed
  strandSpeed: { min: 1, max: 6 }, // speed range the strand count follows
  strandsStorm: 4,
  length: { min: 26, max: 40 },
  height: { min: 0.7, max: 1.7 },
  thickness: 0.09,
  thicknessGust: 0.03,
  tail: 0.35,
  opacity: 0.3,
  envMix: 0.8, // share left to the scene; the ribbon adds the rest as air light
  envMixNight: 0.25,
  nightOpacity: 0.9,
  duration: 5.5, // s per ribbon at speed 3.5
  spawnRadius: 9,
  rough: {
    extraStrands: 2,
    length: 1.4,
    height: { min: 0.3, max: 1.1 },
    width: 2.2,
    lift: 1.3,
    frequency: 1.8,
  },
  winterRoughness: 0.6,
} as const satisfies WindLinesConfig;

export const AIR_TINT = {
  keyHue: 0.35, // 0 white, 1 key light colour
  dayBrightness: 0.85,
  nightBrightness: 0.15,
  keyIntensityRef: 3.5, // key intensity counted as full sun
  maxBrightness: 0.85, // per channel, keeps streaks off white
  weatherDesat: 0.5,
  weatherDim: 0.2,
  weatherOpacityDrop: 0.25,
  nightLumLow: 0.02, // fog luminance counted as night
  nightLumHigh: 0.25, // and as full day
  nightOpacity: 0.6,
} as const satisfies AirTintConfig;
