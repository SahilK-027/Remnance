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
  seasonReason:
    'Earned by playing through a full {season}. Wear it from Outfits.',
  witness: [
    {
      event: 'bloodMoon',
      outfit: 'bloodmoon',
      reason: 'Earned by seeing a blood moon. Wear it from Outfits.',
    },
    {
      event: 'aurora',
      outfit: 'aurora',
      reason: 'Earned by seeing the aurora. Wear it from Outfits.',
    },
  ],
  finale: {
    outfit: 'blackmagic',
    reason: 'Earned by completing all three shrines. Wear it from Outfits.',
  },
} as const satisfies AchievementsConfig;
