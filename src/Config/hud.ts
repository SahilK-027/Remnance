import type {
  FieldNoticesConfig,
  HudMotionConfig,
  NoticesConfig,
  ObjectiveConfig,
  PetHealthConfig,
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
  full: 'Golden heart: takes 6 hearts of damage first.',
  empty: 'Golden heart: cook a Goldcap mushroom to get it.',
} as const;

export const NOTICES = {
  iconSheet: '/assets/icons/hud_icons.svg',
  gap: 0.45,
  toastHold: 2.6,
  toastChainHold: 2.4,
  readBase: 1,
  readRate: 15,
  toastWaitMax: 3,
  toastStale: 9,
  bannerHold: 3.4,
  bannerAccent: [255, 217, 102],
} as const satisfies NoticesConfig;

export const FIELD_NOTICES = {
  kiroWorn: 'Kiro is hurt. Press [E] next to him to heal him.',
  kiroSenses: 'Wolves nearby',
  revaSenses: 'Bats nearby',
  kiroFinds: 'Animal nearby',
  shioFinds: 'Koi nearby',
  sendToAttack: 'Send to attack',
  sendToHunt: 'Send to hunt',
  kiroShore: 'Kiro cannot swim. He waits on the shore.',
  kiroLostTrail: 'The animal got away from Kiro.',
  revaStruck: 'Reva stopped the bat attack.',
  stuck: 'Stuck? Press [Esc] and choose I’m stuck.',
  glideRepeat: 20,
  mountUnreachable: '{name} cannot reach you here. Try open ground.',
  kiroHealHint: ' · press E next to him to heal',
  mountDowned:
    '{name} is worn out and cannot move. Wolves can hurt you until {name} recovers.',
  noWeapon: 'No weapon yet. Look for a stick on the ground in the Blue region.',
  stickPicked:
    'Press [{weapon}] to take out the stick, then again to swing it.',
  stickWaiting: 'Press [{switch}] to switch to the stick.',
  stickCount: 'Stick {found} of {all}.',
  stickNext: 'Find {left} more to improve it.',
  stickEquip: 'Equip it from Weapons in the Inventory.',
  noGlider: 'No paraglider yet. Find one in a chest.',
  noScope:
    'No binoculars yet. Find them in the chest under the dinosaur bones in the Blue region.',
  padNoGlider:
    'You have no paraglider, so the fall will hurt you. Find one in a chest.',
  shrineNeedsBow: 'You need a bow. Find it in the chest near the Blue Shrine.',
  horseAway: 'Horo is not with you. Equip him in the Inventory.',
  missingRepeat: 8,
  chestLocked: {
    wolf: 'Defeat the wolf to open this chest.',
    wolfNoStick: 'Find a stick to fight the wolf.',
    wolves: 'Defeat both wolves to open this chest.',
    wolvesNoBow: 'Two wolves guard this chest. Get the bow, then come back.', // the pack stays away until she owns the bow
    rings: 'Complete the ring trial to open it.',
    hurdles: 'Complete the hurdle trial to open it.',
    hurdlesNoHorse:
      'Complete the hurdle trial to open it. You need a horse first.',
  },
  ringsStart: 'Press [{glide}] to glide through all 8 rings to the rock tower.',
  ringsDone: 'Ring trial complete. Open the chest here.',
  ringsMissed: 'Go back to the hill to retry.',
  ringsShort: 'You need all of them. Go back to the hill.',
  hurdlesTitle: 'Hurdle trial',
  hurdlesGuide: {
    locked: 'You need a horse. Win the ring trial in the Red region.',
    away: 'Equip Horo in the Inventory to start.',
    call: 'Call Horo to start.',
    mount: 'Get on Horo to start.',
    gate: 'Ride Horo to the start gate.',
    ready: 'Jump all 10 hurdles in {limit} s. {sprint} gallop, {jump} jump.',
  },
  hurdlesCall: 'Call Horo',
  hurdlesStart: 'Start the hurdle trial',
  hurdlesGo: 'GO',
  hurdlesRestart: 'Restart',
  hurdlesDone: 'Open the chest by the flag.',
  hurdlesDoneAgain: 'You completed the trial again.',
  hurdlesRecord: 'New best time!',
  hurdlesBest: 'Best {time} s',
  hurdlesFailed: {
    time: 'You ran out of time.',
    dismounted: 'You got off Horo.',
    left: 'You left the course.',
  },
  revealedKicker: 'Region unlocked',
  revealedTitle: '{region} Shrine complete',
  finishKicker: 'All shrines complete',
  finishSub: 'The whole island is unlocked',
  wolfScent:
    'Wolf nearby. Take out the bow with [{weapon}], then press [{weapon}] to aim.',
  kumaFights:
    'Wolf nearby. Kuma can fight it. Press [{ride}] to ride him, then [{attack}] to attack.',
  sentryTip:
    'Wolf nearby. Take out your weapon with [{weapon}]. Step aside when it leaps, then press [{weapon}] to hit it.',
  sentryBeaten: 'You beat the wolf. You can open the chest now.',
  chestGuardsBeaten: 'You beat both wolves. You can open the chest now.',
  wolfNear: 20,
} as const satisfies FieldNoticesConfig;

export const REGION_CARD = {
  settle: 2,
  firstHold: 4.5,
  revisitHold: 3,
  titles: ['Blue Region', 'Red Region', 'Green Region'],
  lore: [
    'Find 3 keys to open the Blue Shrine.',
    'Find 3 keys to open the Red Shrine.',
    'Find 3 keys to open the Green Shrine.',
  ],
} as const satisfies RegionCardConfig;

export const TRIAL_RESULT = {
  failed: { title: 'Trial failed', primary: 'Try again', secondary: 'Leave' },
  won: { title: 'Trial won', primary: 'Continue', secondary: 'Ride again' },
} as const satisfies TrialResultConfig;

export const OBJECTIVE = {
  tint: 0x9fd8ff,
  tick: 0.1,
  sealedNear: 30,
  routeNear: 60, // m, the tip on how to reach a key waits until it is this close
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
  doneTitle: 'All shrines complete',
  doneReason: 'You can keep exploring the island.',
  sealedText: 'This shrine is locked for now.',
  keysTitle: 'Find the shrine keys',
  keysReason: 'follow the arrow',
} as const satisfies ObjectiveConfig;

export const STAMINA_WHEEL = {
  chest: 0.75,
  sliceLife: [0.35, 0.7], // s a spending slice gathers before it cuts
  cutFade: 0.18, // s a cut slice keeps its red glow
  burst: {
    least: 0.1, // share lost in one frame that counts as a big cost, like a sword spin
    hold: 0.4, // how long the lost part stays lit before it shrinks
    ease: 7, // 1/s
    slowest: 0.25, // share per s, so the end of a drain does not crawl
  },
  critical: 0.25,
  follow: 18, // 1/s screen position easing
  reach: 0.7, // of the way from the screen middle to its edges, the furthest Inyo's wheel goes
} as const satisfies StaminaWheelConfig;

export const PET_HEALTH = {
  kiro: {
    name: 'Kiro',
    icon: '/assets/textures/icons/companions/kiro.webp',
  },
  kuma: {
    name: 'Kuma',
    icon: '/assets/textures/icons/companions/kuma.webp',
  },
} as const satisfies PetHealthConfig;
