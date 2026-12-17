import type { AchievementsConfig } from '../Types/achievements';

export const ACHIEVEMENTS = {
  poll: 0.5,
  witnessShare: 0.5,
  seasonOutfits: {
    spring: 'spring',
    rain: 'monsoon',
    autumn: 'autumn',
    winter: 'winter',
  },
  seasonNames: {
    spring: 'spring',
    rain: 'monsoon',
    autumn: 'autumn',
    winter: 'winter',
  },
  seasonReason: 'For living through a full {season}.',
  witness: [
    {
      event: 'bloodMoon',
      outfit: 'bloodmoon',
      reason: 'For witnessing a blood moon.',
    },
    { event: 'aurora', outfit: 'aurora', reason: 'For witnessing the aurora.' },
  ],
  finale: {
    outfit: 'blackmagic',
    reason: 'For lifting every veil. Dyed in night and old ink.',
  },
} as const satisfies AchievementsConfig;
