import type {
  HudMotionConfig,
  NoticesConfig,
  ObjectiveConfig,
  RegionCardConfig,
} from '../Types/hud';

export const HUD_MOTION = {
  enter: 0.28,
  exit: 0.2,
  reflow: 0.32,
  rise: 10,
} as const satisfies HudMotionConfig;

export const GOLD_HEART_TIP = {
  full: 'Golden heart. Holds six hearts of damage and takes hits before your red hearts. It does not heal back.',
  empty:
    'Golden heart. Only a Goldcap mushroom fills it, raw or cooked. One grows in each land.',
} as const;

export const NOTICES = {
  iconSheet: '/assets/icons/hud_icons.svg',
  gap: 0.45,
  toastHold: 2.6,
  toastChainHold: 2.4,
  toastWaitMax: 3,
  toastStale: 9,
  bannerHold: 3.4,
  bannerAccent: [255, 217, 102],
} as const satisfies NoticesConfig;

export const REGION_CARD = {
  settle: 2,
  firstHold: 4.5,
  revisitHold: 3,
  titles: ['Stillwater Vale', 'Ashfall Ridge', 'Deepwood Valley'],
  lore: [
    'Lanterns once drifted on this lake at dusk.',
    'The light here never quite finishes setting.',
    'Old fires sleep under these stones.',
  ],
} as const satisfies RegionCardConfig;

export const OBJECTIVE = {
  tick: 0.1,
  sealedNear: 30,
  compass: [
    'north',
    'north-east',
    'east',
    'south-east',
    'south',
    'south-west',
    'west',
    'north-west',
  ],
  doneTitle: 'The island remembers',
  doneReason: 'Go where you like. Memories wait in the Inventory',
  sealedText: 'This memory is still asleep.',
  keysTitle: "Find the shrine's remnants",
  keysReason: 'follow the needle',
} as const satisfies ObjectiveConfig;
