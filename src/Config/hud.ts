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
  pictureWait: 4, // longest a card waits for its picture before it shows without it
  toastStale: 9,
  titleHold: 3.8,
  titleFade: 0.6, // the end of the hold, spent fading, as long as placeTitle.scss takes
} as const satisfies NoticesConfig;

export const FIELD_NOTICES = {
  kiroWorn: 'Kiro is hurt. Press [E] next to him to heal him.',
  kiroFinds: 'Animal nearby',
  shioFinds: 'Koi nearby',
  sendToHunt: 'Send to hunt',
  kiroShore: 'Kiro cannot swim. He waits on the shore.',
  kiroLostTrail: 'The animal got away from Kiro.',
  revaStruck: 'The bats chase Reva now. She keeps them busy for 20 seconds.',
  stuck: 'Stuck? Press [Esc] and choose I’m stuck.',
  glideRepeat: 20,
  mountUnreachable: '{name} cannot reach you here. Try open ground.',
  kiroHealHint: ' · press E next to him to heal',
  mountDowned: '{name} is hurt and has to rest. Enemies can hurt you now.',
  mountDownedRiding:
    '{name} is hurt and has to rest. Press [{ride}] to get off.',
  noWeapon: 'No weapon yet. Find a stick in Stillwater Vale.',
  wakeHold: 7, // the first two seconds pass while the screen is still black after a death
  stickPicked:
    'Press [{weapon}] to take out the stick. Then click or press [{weapon}] to hit.',
  stickWaiting: 'Press [{switch}] to switch to the stick.',
  stickCount: 'Stick {found} of {all}.',
  stickNext: 'Find {left} more to improve it.',
  stickEquip: 'Equip it from Weapons in the Inventory.',
  noGlider: 'No paraglider yet. Find one in a chest.',
  noScope: 'Find binoculars at the dinosaur bones in Stillwater Vale.',
  padNoGlider: 'No paraglider yet. The fall will hurt you.',
  shrineNeedsBow: 'You need the bow. Its chest is near the Blue Shrine.',
  horseAway: 'Horo is not with you. Equip him in the Inventory.',
  horseMissing: 'No horse yet. Win the ring trial in Akane Hills.',
  noFood: 'You have no food. Hunt or pick some up.',
  spinTired: 'Not enough stamina for a spin attack.',
  chestRiding: 'Get off {pet} to open the chest.',
  wallLocked: 'Complete the {shrine} Shrine to open {region}.',
  missingRepeat: 4,
  chestLocked: {
    wolf: 'Defeat the wolf to open this chest.',
    wolfNoStick: 'Find a stick to fight the wolf.',
    bonkies: 'Defeat both Bonkies to open this chest.',
    bonkiesNoWeapon: 'Find a weapon to fight the Bonkies.',
    bonkiesRiding: 'Get off {pet} to fight the Bonkies.',
    rings: 'Complete the ring trial to open it.',
    hurdles: 'Complete the hurdle trial to open it.',
    hurdlesNoHorse: 'Win a horse, then complete the hurdle trial.',
  },
  ringsStart: 'Press [{glide}] and glide through all 8 rings.',
  ringsTitle: 'Ring Trial',
  ringsDone: 'Open the chest here.',
  ringsMissed: 'Go back to the hill to retry.',
  ringsAbandoned:
    'You left the tower without opening the chest. Go back to the hill to retry.',
  ringsShort: 'You need all of them. Go back to the hill.',
  hurdlesTitle: 'Hurdle Trial',
  hurdlesGuide: {
    locked: 'You need a horse. Win the ring trial in Akane Hills.',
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
  revealedTitle: '{region} Shrine Complete',
  revealedSub: '{region} is now open',
  finishTitle: 'All Shrines Complete',
  wolfScent: 'Wolf nearby. Get your bow out and press [{weapon}] to aim.',
  kumaFights:
    'Wolf nearby. Kuma protects you. To defeat it, ride him with [{ride}] and attack with [{attack}].',
  sentryTip:
    'Wolf nearby. Press [{weapon}] to take out your weapon. Dodge its leap.',
  sentryArmed:
    'Wolf nearby. Dodge its leap, then click or press [{weapon}] to hit it.',
  sentryBeaten: 'You beat the wolf. You can open the chest now.',
  bonkiesBeaten: 'You beat both Bonkies. You can open the chest now.',
  wolfNear: 20,
} as const satisfies FieldNoticesConfig;

export const REGION_CARD = {
  settle: 2,
  firstHold: 4.5,
  revisitHold: 3,
} as const satisfies RegionCardConfig;

export const TRIAL_RESULT = {
  failed: { title: 'Trial failed', primary: 'Try again', secondary: 'Leave' },
  won: { title: 'Trial won', primary: 'Continue', secondary: 'Ride again' },
} as const satisfies TrialResultConfig;

export const OBJECTIVE = {
  tint: 0x9fd8ff,
  tick: 0.1,
  sealedNear: 30,
  routeNear: 60, // the tip on how to reach a key waits until it is this close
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
  sliceLife: [0.35, 0.7], // time a spending slice gathers before it cuts
  cutFade: 0.18, // time a cut slice keeps its red glow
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
