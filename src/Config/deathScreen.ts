import type { DeathScreenConfig } from '../Types/deathScreen';
import { PLAYER } from './player';

const { deathWatch, deathFade, deathHold } = PLAYER.health;
const SCATTER_TIME = 0.5;

export const DEATH_SCREEN = {
  title: 'You died',
  gatherAt: 1.2, // after the last heart is lost, just before Inyo hits the ground
  gatherTime: 2.1,
  scatterAt: deathWatch + deathFade + deathHold - SCATTER_TIME, // the words are gone as she wakes
  scatterTime: SCATTER_TIME,
  scatterShare: 0.6, // how much of the starting vapour the words turn back into
  appearShare: 0.55, // share of the gathering over which the words fade in
  noiseScale: 0.55, // waves per em, low so whole letters bend instead of breaking up
  warp: 2.4, // em
  blur: 0.13, // em
  stretch: 0.3, // extra width at the start
  rise: 0.35, // em the words drift up while they scatter
} as const satisfies DeathScreenConfig;
