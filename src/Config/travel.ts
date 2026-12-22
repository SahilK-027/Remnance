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
        stat: 'Finds food',
        text: 'Finds food near you and marks it on your map.',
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
        stat: 'Catches koi',
        text: 'Near koi, take out the bow and press R to send him.',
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
        stat: 'Stops bats',
        text: 'When bats are near, press R to send her to attack.',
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
        text: 'Earned by walking 20 km. Wear it from Outfits.',
        art: `${ART}/reward_outfit_jungle.webp`,
      },
    },
  ],
  maxStep: 60,
};
