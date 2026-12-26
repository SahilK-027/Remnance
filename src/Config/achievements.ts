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
  seasonReason: 'You played a full {season}. Wear it from Outfits.',
  witness: [
    {
      event: 'bloodMoon',
      outfit: 'bloodmoon',
      reason: 'You saw a blood moon. Wear it from Outfits.',
    },
    {
      event: 'aurora',
      outfit: 'aurora',
      reason: 'You saw the aurora. Wear it from Outfits.',
    },
  ],
  finale: {
    outfit: 'blackmagic',
    reason: 'You completed all three shrines. Wear it from Outfits.',
  },
} as const satisfies AchievementsConfig;
