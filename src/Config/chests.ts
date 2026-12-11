import type { ChestsConfig } from '../Types/chests';

const ART = '/assets/textures/rewards';

export const CHESTS: ChestsConfig = {
  spots: [
    { id: 'blueBow', x: -12, z: 138, yaw: -0.34, reward: 'goldcap' }, // 14 m from the fresh start
    { id: 'blueGlider', x: 82.3, z: 200.9, yaw: 1.2, reward: 'glider' }, // inside the T Rex ribcage
    { id: 'blueFood', x: -18, z: 280, yaw: 2.6, reward: 'bow' }, // 17 m from the Blue Shrine
    { id: 'redFood', x: -196, z: -168, yaw: 0.54, reward: 'embercap' },
    {
      id: 'greenOutfit',
      x: 90,
      z: -148,
      yaw: 0.68,
      reward: 'outfitBlackMagic',
    }, // hilltop 21 m over its foot
    { id: 'greenFood', x: 260, z: -142, yaw: -1.02, reward: 'frostcap' },
  ],
  reach: 2.2,
  clip: 'Open',
  cardDelay: 0.45,
  lockTime: 0.6,
  collider: { halfWidth: 0.5, halfHeight: 0.46, halfDepth: 0.44 },
  glow: {
    color: 0xffd98a,
    shafts: 7,
    height: 1.4,
    spread: 0.32,
    brightness: 0.3,
    baseWidth: 0.18,
    topWidth: 0.55,
    tilt: 0.4,
    coreRadius: 0.28,
    mouthHeight: 0.36,
    rise: { start: 0.08, end: 0.5 },
    fade: 1,
  },
  rewards: {
    bow: { kind: 'gear', gear: 'bow' },
    glider: { kind: 'gear', gear: 'glider' },
    outfitBlackMagic: { kind: 'outfit', outfit: 'blackmagic' },
    goldcap: { kind: 'food', food: 'mushroom_goldcap', count: 2 },
    embercap: { kind: 'food', food: 'mushroom_embercap', count: 3 },
    frostcap: { kind: 'food', food: 'mushroom_frostcap', count: 3 },
  },
  cards: {
    bow: {
      kicker: 'Found in a chest',
      name: "Traveller's Bow",
      stat: 'Hunt · Defend',
      text: 'A light bow strung with gut. Good for rabbits, better for wolves.',
      art: `${ART}/reward_bow.webp`,
    },
    glider: {
      kicker: 'Found in a chest',
      name: 'Paraglider',
      stat: 'Glide',
      text: 'Woven sail on a bent frame. Jump from high ground and ride the air down.',
      art: `${ART}/reward_glider.webp`,
    },
    outfitBlackMagic: {
      kicker: 'Outfit',
      name: 'Black Magic',
      stat: null,
      text: 'Dyed in night and old ink. The forest forgets you a little less.',
      art: `${ART}/reward_outfit_blackmagic.webp`,
    },
    goldcap: {
      kicker: 'Ingredient',
      name: 'Goldcap ×2',
      stat: null,
      text: 'A rare golden mushroom. Cooked, it warms the heart.',
      art: `${ART}/reward_goldcap.webp`,
    },
    embercap: {
      kicker: 'Ingredient',
      name: 'Embercap ×3',
      stat: null,
      text: 'Warm to the touch, even in snow.',
      art: `${ART}/reward_embercap.webp`,
    },
    frostcap: {
      kicker: 'Ingredient',
      name: 'Frostcap ×3',
      stat: null,
      text: 'Cool and bright. Grows where the mist sits longest.',
      art: `${ART}/reward_frostcap.webp`,
    },
  },
};
