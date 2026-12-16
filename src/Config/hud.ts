import type {
  FieldNoticesConfig,
  HudMotionConfig,
  NoticesConfig,
  ObjectiveConfig,
  RegionCardConfig,
  StaminaWheelConfig,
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

export const FIELD_NOTICES = {
  kiroWorn: 'Kiro is worn out',
  kiroSenses: 'Kiro senses wolves',
  revaSenses: 'Reva senses bats',
  kiroShore: 'Kiro waits on the shore',
  kiroLostTrail: 'Kiro lost the trail',
  revaStruck: 'Reva struck a bat and broke the charge',
  glideTooLowGround: 'Too low to glide. Jump from a ledge or a peak.',
  stuck: 'Stuck? Open the menu with Esc and choose I’m stuck.',
  glideTooLowAir: 'Too low to glide. Needs {need} m, you have {have} m.',
  glideRepeat: 20,
  noBow: 'No bow yet. Search the chests to find one.',
  noGlider: 'No glider yet. Search the chests to find one.',
  missingRepeat: 8,
  revealedKicker: 'Region revealed',
  revealedTitle: 'The {region} woods remember.',
  finishKicker: 'Every veil lifted',
  finishSub: 'The island remembers',
  wolfScent:
    'A wolf has your scent. Ready your bow with {bow}, hold {aim} to aim',
  wolfNear: 20,
} as const satisfies FieldNoticesConfig;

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
  tint: 0x9fd8ff, // fallback needle and count colour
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

export const STAMINA_WHEEL = {
  chest: 0.75, // anchor height on Inyo, share of her height
  sliceLife: [0.35, 0.7], // s a spending slice gathers before it cuts
  cutFade: 0.18, // s a cut slice keeps its red glow
  critical: 0.25, // below this share the green blinks red
  follow: 18, // 1/s screen position easing
} as const satisfies StaminaWheelConfig;
