import type { ChestsConfig } from '../Types/chests';

const ART = '/assets/textures/rewards';

export const CHESTS: ChestsConfig = {
  layout: 2, // raise when spot ids change, so older saves remap
  legacyIds: {
    blueBow: 'blueGoldcap',
    blueFood: 'blueBow',
    greenOutfit: 'greenGoldcap',
  }, // id in layout 1 → id now
  spots: [
    { id: 'blueGoldcap', x: -12, z: 138, yaw: -0.34, reward: 'scope' }, // 14 m from the fresh start; keeps the id of its first reward for older saves
    {
      id: 'blueGlider',
      x: -167.4,
      z: 197.8,
      yaw: Math.PI,
      reward: 'glider',
      perched: true,
    }, // on the river spire's crown, reached over the floating rocks
    { id: 'blueBow', x: -18, z: 280, yaw: 2.6, reward: 'bow' }, // 17 m from the Blue Shrine
    { id: 'redFood', x: -182, z: -125, yaw: 1.05, reward: 'embercap' }, // beside the Red Shrine
    {
      id: 'redTrailriderOutfit',
      x: -70,
      z: -156,
      yaw: -1.21,
      reward: 'trailrider',
    }, // hilltop 10 m over its foot, facing the Red Shrine
    {
      id: 'greenGoldcap',
      x: 342,
      z: -106,
      yaw: -2.45,
      reward: 'goldcap',
    }, // in front of the Sea King remnant, facing the Green Shrine
    { id: 'greenFood', x: 277, z: -189, yaw: -1.02, reward: 'frostcap' }, // beside the Green Shrine
    {
      id: 'redHoro',
      x: -254.4,
      z: -186.1,
      yaw: Math.PI / 2,
      reward: 'horo',
      perched: true,
      sealed: true,
    }, // on the ring spire's crown, facing the last ring; opens once the ring trial is won
    {
      id: 'greenVenom',
      x: 58.4,
      z: -8.9,
      yaw: 1.31,
      reward: 'venom',
      sealed: true,
    }, // in front of the hurdle trial's flag, facing the field; opens once that trial is won
  ],
  reach: 2.2,
  sealedReach: 3.5, // the locked message shows within this distance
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
    scope: { kind: 'gear', gear: 'scope' },
    goldcap: { kind: 'food', food: 'mushroom_goldcap', count: 1 },
    embercap: { kind: 'food', food: 'mushroom_embercap', count: 3 },
    frostcap: { kind: 'food', food: 'mushroom_frostcap', count: 3 },
    trailrider: { kind: 'outfit', outfit: 'trailrider' },
    venom: { kind: 'arrow', arrow: 'poison' },
    horo: {
      kind: 'horo',
      at: { x: -266, z: -192, yaw: Math.PI / 2 }, // the dry bank west of the spire, facing it
    },
  },
  cards: {
    bow: {
      kicker: 'Found in a chest',
      name: 'Bow',
      stat: 'Hunt and defend',
      text: 'Press B to take it out, Q to aim and click to shoot.',
      art: `${ART}/reward_bow.webp`,
    },
    glider: {
      kicker: 'Found in a chest',
      name: 'Paraglider',
      stat: 'Glide',
      text: 'Jump from high ground and press G to glide.',
      art: `${ART}/reward_glider.webp`,
    },
    scope: {
      kicker: 'Found in a chest',
      name: 'Binoculars',
      stat: 'Look and mark',
      text: 'Press C to look far away. Click to mark a spot on your map.',
      art: `${ART}/reward_scope.webp`,
    },
    goldcap: {
      kicker: 'Ingredient',
      name: 'Goldcap',
      stat: null,
      text: 'A rare mushroom. Cook it to fill an extra golden heart.',
      art: `${ART}/reward_goldcap.webp`,
    },
    embercap: {
      kicker: 'Ingredient',
      name: 'Embercap ×3',
      stat: null,
      text: 'Cook them for Guard: you take 25% less damage.',
      art: `${ART}/reward_embercap.webp`,
    },
    frostcap: {
      kicker: 'Ingredient',
      name: 'Frostcap ×3',
      stat: null,
      text: 'Cook them for Steady: stamina drains 30% slower.',
      art: `${ART}/reward_frostcap.webp`,
    },
    trailrider: {
      kicker: 'Outfit',
      name: 'Trail Rider',
      stat: null,
      text: 'A new outfit. Wear it from Outfits in the Inventory.',
      art: '', // drawn from the outfit model when the card shows
    },
    horo: {
      kicker: 'Companion',
      name: 'Horo',
      stat: 'Ride and swim',
      text: 'Equip Horo in the Inventory. Then press F to ride him and X to call him.',
      art: '/assets/textures/icons/companions/horo.webp',
    },
    venom: {
      kicker: 'New arrow',
      name: 'Poison Arrow',
      stat: null,
      text: 'Leaves a poison cloud. Hold V with the bow out to change arrows.',
      art: '/assets/icons/arrow_poison.svg',
    },
  },
};
