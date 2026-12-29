import type { ChestsConfig } from '../Types/chests';
import { BONKIES } from './bonkies';

const ART = '/assets/textures/rewards';

export const CHESTS: ChestsConfig = {
  layout: 2, // raise when spot ids change, so older saves remap
  legacyIds: {
    blueBow: 'blueGoldcap',
    blueFood: 'blueBow',
    greenOutfit: 'greenGoldcap',
  }, // id in layout 1 → id now
  spots: [
    {
      id: 'blueGoldcap',
      x: 81.61,
      z: 202.15,
      yaw: -1.94,
      reward: 'scope',
      sealed: BONKIES.isOn,
    }, // inside the rib cage of the Blue region's dinosaur bones, facing out between two ribs; opens once both Bonkies there are beaten; keeps the id of its first reward for older saves
    {
      id: 'blueGlider',
      x: -167.4,
      z: 197.8,
      yaw: Math.PI,
      reward: 'glider',
      perched: true,
    }, // on the river spire's crown, reached over the floating rocks
    {
      id: 'blueBow',
      x: -9.6,
      z: 256.7,
      yaw: -2.44,
      reward: 'bow',
      sealed: true,
    }, // in the open in front of the Blue Shrine, seen from the path; opens once the wolf beside it is beaten
    {
      id: 'blueWolfGoldcap',
      x: -281,
      z: 239,
      yaw: 1.46,
      reward: 'goldcap',
    }, // in the far east of the Blue region, facing the shrine, two wolves near it
    { id: 'redFood', x: -320.5, z: 26.5, yaw: 2.39, reward: 'fire' }, // in the open woods north-east of the Red Shrine, two wolves guard it; keeps the id of its first reward for older saves
    {
      id: 'redTrailriderOutfit',
      x: -260.5,
      z: -209.25,
      yaw: Math.PI,
      reward: 'trailrider',
      sealed: BONKIES.isOn,
    }, // inside the rib cage of the Red region's dinosaur bones, facing out between two ribs; opens once both Bonkies there are beaten
    {
      id: 'greenGoldcap',
      x: 353.5,
      z: -107.5,
      yaw: Math.PI,
      reward: 'goldcap',
      sealed: BONKIES.isOn,
    }, // inside the ribs of the Sea King remnant; opens once both Bonkies there are beaten
    { id: 'greenFood', x: 119, z: -308, yaw: 0.89, reward: 'frostcap' }, // in the south of the Green region, three wolves guard it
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
  collider: { halfWidth: 0.53, halfHeight: 0.46, halfDepth: 0.46 },
  openLid: {
    halfWidth: 0.515,
    halfHeight: 0.72,
    halfDepth: 0.33,
    behind: 0.75, // from the chest's middle to the lid's once it leans back
  },
  shoveSpeed: 2.4, // moves Inyo out from under the lid before it swings over her
  navRadius: 1,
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
    mouthHeight: 0.44,
    rise: { start: 0.08, end: 0.5 },
    fade: 1,
  },
  rewards: {
    bow: { kind: 'gear', gear: 'bow' },
    glider: { kind: 'gear', gear: 'glider' },
    scope: { kind: 'gear', gear: 'scope' },
    goldcap: { kind: 'food', food: 'mushroom_goldcap', count: 1 },
    fire: { kind: 'arrow', arrow: 'fire' },
    frostcap: { kind: 'food', food: 'mushroom_frostcap', count: 3 },
    trailrider: { kind: 'outfit', outfit: 'trailrider' },
    venom: { kind: 'arrow', arrow: 'poison' },
    lightning: { kind: 'arrow', arrow: 'lightning' }, // the Blue Shrine's reward
    sword: { kind: 'gear', gear: 'sword' }, // the Red Shrine's reward
    horo: {
      kind: 'horo',
      at: { x: -272, z: -182, yaw: 1.73 }, // the dry bank west of the spire, facing it and clear of the Bonkies
    },
  },
  cards: {
    bow: {
      kicker: 'Found in a chest',
      name: 'Bow',
      stat: 'Hunt and defend',
      text: 'Press Y to take it out, Y again to aim. Click to shoot.',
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
      text: 'Press B to look far away. Click to mark a spot on your map.',
      art: `${ART}/reward_scope.webp`,
    },
    goldcap: {
      kicker: 'Ingredient',
      name: 'Goldcap',
      stat: null,
      text: 'A rare mushroom. Cook it to fill an extra golden heart.',
      art: `${ART}/reward_goldcap.webp`,
    },
    fire: {
      kicker: 'New arrow',
      name: 'Fire Arrow',
      stat: null,
      text: 'Defeats a whole group of bats or bees. Press V to change arrows.',
      art: '/assets/textures/icons/arrows/fire.webp',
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
      name: 'Trail Rider Inyo',
      stat: null,
      text: 'A new outfit. Wear it from Outfits in the Inventory.',
      art: '', // drawn from the outfit model when the card shows
    },
    horo: {
      kicker: 'Companion',
      name: 'Horo',
      stat: 'Ride and swim',
      text: 'Equip him in the Inventory. Press F to ride, X to call.',
      art: '/assets/textures/icons/companions/horo.webp',
    },
    venom: {
      kicker: 'New arrow',
      name: 'Poison Arrow',
      stat: null,
      text: 'Defeats a deer in 1 hit. Press V to change arrows.',
      art: '/assets/textures/icons/arrows/poison.webp',
    },
    lightning: {
      kicker: 'New arrow',
      name: 'Lightning Arrow',
      stat: null,
      text: 'Defeats half of a bat group. Press V to change arrows.',
      art: '/assets/textures/icons/arrows/lightning.webp',
    },
    sword: {
      kicker: 'New weapon',
      name: 'Scarlet Saber',
      stat: 'Attack up close',
      text: 'Press Y to take it out. Click or press Y to attack, hold to spin.',
      art: `${ART}/reward_sword.webp`,
    },
  },
};
