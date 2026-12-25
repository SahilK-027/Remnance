import type { CompletionPart, LevelsConfig, SideQuest } from '../Types/journey';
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
      'Find the bow in the chest near the Blue Shrine.',
      'Defeat a wild wolf with arrows or the sword.',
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
      "Go to Yuta's home in the deep woods. It is marked on your map.",
      'Talk to Yuta by the campfire.',
      'Agree to take care of Kuma.',
      `Collect ${String(YUTA_TALK.honey.need)} honeycombs from beehives and bring them to Kuma.`,
    ],
  },
];

export const COMPLETION: readonly CompletionPart[] = [
  { id: 'shrines', label: 'Shrines', xp: 400 },
  { id: 'quests', label: 'Side quests', xp: 150 },
  { id: 'keys', label: 'Shrine keys', xp: 80 },
  { id: 'chests', label: 'Chests', xp: 50 },
  { id: 'companions', label: 'Companions', xp: 80 },
  { id: 'weapons', label: 'Weapons and sticks', xp: 40 },
  { id: 'arrows', label: 'Special arrows', xp: 100 },
  { id: 'outfits', label: 'Outfits', xp: 40 },
  { id: 'recipes', label: 'Recipes cooked', xp: 15 },
  { id: 'explored', label: 'Map explored', xp: 5 },
];

export const LEVELS: LevelsConfig = {
  count: 10, // the last one needs everything done
  curve: 1.4,
};
