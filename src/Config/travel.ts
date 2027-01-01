import type { TravelConfig } from '../Types/travel';

const ART = '/assets/textures/rewards';
const COMPANION_ICONS = '/assets/textures/icons/companions';

export const TRAVEL: TravelConfig = {
  milestones: [
    {
      id: 'mavi',
      field: 'total',
      metres: 400,
      companion: 'mavi',
      outfit: 'mavi',
      card: {
        kicker: 'Companion',
        name: 'Mavi the Macaw',
        stat: 'Finds food',
        text: 'Finds food near you and marks it on your map.',
        art: `${COMPANION_ICONS}/mavi.webp`,
      },
    },
    {
      id: 'shio',
      field: 'swum',
      metres: 2000,
      companion: 'shio',
      outfit: null,
      card: {
        kicker: 'Companion',
        name: 'Shio the Otter',
        stat: 'Catches koi',
        text: 'When koi are near, press R to send him.',
        art: `${COMPANION_ICONS}/shio.webp`,
      },
    },
    {
      id: 'reva',
      field: 'total',
      metres: 6000,
      companion: 'reva',
      outfit: 'reva',
      card: {
        kicker: 'Companion',
        name: 'Reva the Owl',
        stat: 'Keeps bats busy',
        text: 'When bats attack, they chase her for 20 seconds.',
        art: `${COMPANION_ICONS}/reva.webp`,
      },
    },
    {
      id: 'jungle',
      field: 'onFoot',
      metres: 20000,
      companion: null,
      outfit: 'jungle',
      card: {
        kicker: 'Outfit',
        name: 'Jungle Inyo',
        stat: null,
        text: 'Earned by walking 20 km. Wear it from Outfits.',
        art: `${ART}/reward_outfit_jungle.webp`,
      },
    },
  ],
  maxStep: 60,
};
