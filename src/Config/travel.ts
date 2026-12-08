import type { TravelConfig } from '../Types/travel';

const ART = '/assets/textures/rewards';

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
        stat: 'Forage',
        text: 'Forages food and marks it on your map. Mavi outfit unlocked too.',
        art: `${ART}/reward_mavi.webp`,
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
        stat: 'Swim · Koi',
        text: 'Swims beside you and dives for koi when you send him.',
        art: `${ART}/reward_shio.webp`,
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
        stat: 'Guard · Torch',
        text: 'Keeps watch beside you and lights a torch at dusk. Reva outfit unlocked too.',
        art: `${ART}/reward_reva.webp`,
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
        name: 'Jungle',
        stat: null,
        text: 'For walking 20 km on foot.',
        art: `${ART}/reward_outfit_jungle.webp`,
      },
    },
  ],
  maxStep: 60,
};
