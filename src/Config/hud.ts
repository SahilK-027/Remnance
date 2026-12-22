import type {
  FieldNoticesConfig,
  HudMotionConfig,
  NoticesConfig,
  ObjectiveConfig,
  RegionCardConfig,
  StaminaWheelConfig,
  TrialResultConfig,
} from '../Types/hud';

export const HUD_MOTION = {
  enter: 0.28,
  exit: 0.2,
  reflow: 0.42,
  rise: 10,
  pop: 0.45,
  stagger: 0.06,
} as const satisfies HudMotionConfig;

export const GOLD_HEART_TIP = {
  full: 'Golden heart: blocks 6 hearts of damage. It never regrows',
  empty: 'Golden heart: cook a Goldcap to fill it.',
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
  stuck: 'Stuck? Open the menu with Esc and choose I’m stuck.',
  glideRepeat: 20,
  horseUnreachable: 'Horo can’t reach you here',
  noBow: 'No bow yet. Search the chests to find one.',
  noGlider: 'No glider yet. Search the chests to find one.',
  noScope: 'No binoculars yet. Search the chests to find them.',
  missingRepeat: 8,
  ringsStart:
    'Ring trial: press {glide} to glide off the hill. Each ring’s updraft lifts you a little. Take all 8 rings in one flight, then land on the spire to open its chest.',
  ringsStartHold: 9,
  ringsDone: 'All 8 rings! The chest on the spire is yours to open.',
  ringsMissed:
    'You came down short of the spire, so all rings are back. Climb the hill to try again.',
  ringsShort:
    'You reached the spire, but its chest opens only after all 8 rings in one flight. Climb the hill to try again.',
  hurdlesTitle: 'Hurdle trial',
  hurdlesGuide: {
    locked: 'You need a horse. Win the ring trial in the Red region first.',
    call: 'Ride Horo to take part.',
    mount: 'Get on Horo.',
    gate: 'Ride Horo to the start gate.',
    ready:
      'Jump all 10 hurdles in any order within {limit} s. {sprint} gallop, {jump} jump.',
  },
  hurdlesCall: 'Call Horo',
  hurdlesStart: 'Start the hurdle trial',
  hurdlesGo: 'GO',
  hurdlesRestart: 'Restart',
  hurdlesDone: 'The chest under the flag is yours to open.',
  hurdlesDoneAgain: 'Another round well ridden.',
  hurdlesRecord: 'New best time!',
  hurdlesBest: 'Best {time} s',
  hurdlesFailed: {
    time: 'You ran out of time.',
    dismounted: 'You got off Horo.',
    left: 'You left the course.',
  },
  revealedKicker: 'Region revealed',
  revealedTitle: 'The {region} woods remember.',
  finishKicker: 'Every veil lifted',
  finishSub: 'The island remembers',
  wolfScent: 'Wolf nearby! Press {bow} for the bow, press {aim} to aim',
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

export const TRIAL_RESULT = {
  failed: { title: 'Trial failed', primary: 'Try again', secondary: 'Leave' },
  won: { title: 'Trial won', primary: 'Continue', secondary: 'Ride again' },
} as const satisfies TrialResultConfig;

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
  doneReason: 'Explore freely. Your memories are in the Inventory',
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
