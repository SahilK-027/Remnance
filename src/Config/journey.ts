import type {
  BadgeTier,
  CompletionPart,
  LevelsConfig,
  SideQuest,
} from '../Types/journey';
import { YUTA_TALK } from './yuta';

export const SIDE_QUESTS: readonly SideQuest[] = [
  {
    id: 'rocks',
    name: 'Floating rocks',
    icon: 'map-rocksTrial',
    region: 0,
    mapIcon: 'rocksTrial',
    reward: 'Paraglider',
    text: 'Jump across the floating rocks to the top of the rock tower.',
    steps: [
      'Go to the floating rocks marker on your map.',
      'Jump from rock to rock until you reach the tower.',
      'Open the chest at the top.',
    ],
  },
  {
    id: 'rings',
    name: 'Ring trial',
    icon: 'map-ringTrial',
    region: 1,
    mapIcon: 'ringTrial',
    reward: 'Horo the horse',
    text: 'Glide through all 8 rings in one flight.',
    steps: [
      'Go to the ring trial marker on your map.',
      'Glide off the hill through all 8 rings.',
      'Land on the rock tower and open the chest.',
    ],
  },
  {
    id: 'hurdles',
    name: 'Hurdle trial',
    icon: 'map-hurdleTrial',
    region: 2,
    mapIcon: 'hurdleTrial',
    reward: 'Poison Arrow',
    text: 'Ride Horo over all 10 hurdles in 50 seconds.',
    steps: [
      'Win Horo in the ring trial first.',
      'Ride him to the start gate and jump all 10 hurdles.',
      'Open the chest by the flag.',
    ],
  },
  {
    id: 'wolf',
    name: 'Tame a wolf',
    icon: 'paw',
    region: null,
    mapIcon: null,
    reward: 'Kiro the wolf',
    text: 'Defeat a wild wolf, then help it.',
    steps: [
      'Find a stick on the ground in Stillwater Vale, or get the bow.',
      'Defeat a wild wolf. The first one is near the Blue Shrine.',
      'While it lies hurt, press E next to it.',
    ],
  },
  {
    id: 'bear',
    name: "Yuta's bear",
    icon: 'map-yutaCamp',
    region: 2,
    mapIcon: 'yutaCamp',
    reward: 'Kuma the bear',
    text: 'Yuta is looking for someone to care for Kuma.',
    steps: [
      "Go to Yuta's home. It is marked on your map.",
      'Talk to Yuta by the campfire.',
      'Agree to take care of Kuma.',
      `Collect ${String(YUTA_TALK.honey.need)} honeycombs from beehives and bring them to Kuma.`,
    ],
  },
];

export const COMPLETION: readonly CompletionPart[] = [
  {
    id: 'explored',
    label: 'Island explored',
    xp: 17,
    news: 'New area explored',
  },
  {
    id: 'shrines',
    label: 'Shrines completed',
    xp: 400,
    news: 'Shrine complete',
  },
  {
    id: 'quests',
    label: 'Side quests finished',
    xp: 150,
    news: 'Side quest complete',
  },
  {
    id: 'keys',
    label: 'Shrine keys collected',
    xp: 80,
    news: 'Shrine key found',
  },
  { id: 'chests', label: 'Chests opened', xp: 50, news: 'Chest opened' },
  {
    id: 'companions',
    label: 'Companions unlocked',
    xp: 80,
    news: 'New companion',
  },
  {
    id: 'weapons',
    label: 'Weapons unlocked',
    xp: 40,
    news: 'New weapon found',
  },
  {
    id: 'arrows',
    label: 'Special arrows unlocked',
    xp: 100,
    news: 'New arrow found',
  },
  { id: 'outfits', label: 'Outfits unlocked', xp: 40, news: 'New outfit' },
  { id: 'masks', label: 'Masks found', xp: 40, news: 'New mask found' },
  { id: 'recipes', label: 'Recipes cooked', xp: 15, news: 'New recipe cooked' },
];

export const BADGES: readonly BadgeTier[] = [
  {
    id: 'stone',
    name: 'Stone',
    from: 0,
    to: 20,
    art: '/assets/textures/ui/badges/stone.webp',
  },
  {
    id: 'bronze',
    name: 'Bronze',
    from: 21,
    to: 40,
    art: '/assets/textures/ui/badges/bronze.webp',
  },
  {
    id: 'silver',
    name: 'Silver',
    from: 41,
    to: 60,
    art: '/assets/textures/ui/badges/silver.webp',
  },
  {
    id: 'gold',
    name: 'Gold',
    from: 61,
    to: 80,
    art: '/assets/textures/ui/badges/gold.webp',
  },
  {
    id: 'crystal',
    name: 'Crystal',
    from: 81,
    to: 99,
    art: '/assets/textures/ui/badges/crystal.webp',
  },
  {
    id: 'legendary',
    name: 'Legendary',
    from: 100,
    to: 100,
    art: '/assets/textures/ui/badges/legendary.webp',
  },
];

export const LEVELS = {
  checkEvery: 0.3,
  allDone: 'You have done everything in the game.',
  up: {
    flight: 0.55,
    land: 0.48, // after the flight starts, just before the badge fades into the corner one
    looks: {
      level: { leave: 1.75, shards: 12, stars: 6, dust: 0 },
      badge: { leave: 2.5, shards: 18, stars: 9, dust: 0 },
      legendary: { leave: 3.6, shards: 18, stars: 14, dust: 18 },
    },
  },
} as const satisfies LevelsConfig;
