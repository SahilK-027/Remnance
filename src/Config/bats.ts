import type { BatsConfig } from '../Types/bats';

export const BAT_STATE = {
  fly: 0, // round the roost or in the pack
  fall: 1, // shot, dropping and sliding downhill
  dead: 2, // on the ground, Inyo can collect it
  gone: 3, // hidden until the swarm refills or respawns
} as const;

export const SWARM_STATE = {
  roost: 0,
  attack: 1,
  wiped: 2, // every bat down, waiting to respawn
} as const;

export const PACK_PHASE = {
  gather: 0, // flying to the hold point in front of Inyo
  hold: 1, // hanging there, the shot window
  windup: 2, // rising and backing off
  charge: 3, // straight line through Inyo
} as const;

export const BATS = {
  length: 1, // m wingtip to wingtip
  streaming: { activeRadius: 110, activeMargin: 15 }, // m from the roost
  roostHeight: { min: 5, range: 4 }, // m above the roost ground
  roostRadius: { min: 3, range: 5 }, // m of a bat's loop round the roost
  roostSpeed: 3.2, // m/s
  flapRate: { roost: 1, chase: 1.6, dive: 2.2 }, // flight clip speed
  aggroRadius: { day: 24, night: 30 }, // m from the roost
  aggroHeight: 25, // m Inyo can be above or below the roost and still be seen
  leashRadius: 45, // m from the roost the attack gives up at
  loseRadius: 30, // m from the pack the attack gives up at
  chaseSpeed: 7.5, // m/s
  diveSpeed: 8, // m/s
  diveEvery: { min: 2.2, range: 1.4 }, // s of hold between charges
  firstDive: 2.6, // s of hold before the first charge
  diveWindup: 0.7, // s
  chargeTime: 2, // s before a charge ends even without passing Inyo
  biteCooldown: 3, // s of hold after a bite
  biteRadius: 0.75, // m across from Inyo
  biteBand: { below: -0.3, above: 2 }, // m above Inyo's feet a bite lands in
  bitesToKill: 3,
  biteHeight: 1.2, // m above Inyo's feet the charge aims at
  turnRate: 6, // velocity easing per second
  separation: 0.5, // m between bats
  separationPush: 6,
  pack: {
    radius: 1.8, // m of the clump
    holdDistance: 10, // m in front of Inyo
    holdHeight: 2.8, // m above her feet
    windupRise: 1.2, // m/s
    windupBack: 1.5, // m/s
    overshoot: 4, // m past Inyo before the pack turns
    gatherReach: 1.5, // m from the hold point the pack starts to hang
    gatherPull: 1.5, // speed per metre to the hold point while gathering
    holdPull: 3, // speed per metre while holding
    sway: 1.3, // rad/s
    swaySpeed: 0.8, // m/s sideways while holding
    chargeTighten: 0.7, // clump size while charging
    slotPull: 4, // speed per metre to a bat's slot
    groundClearance: 1, // m the pack keeps above the ground
  },
  roostFlyHome: 20, // m from its loop point past which a bat flies home at chase speed
  roostPull: 1.5, // speed per metre to the loop point
  groundClearance: 0.5, // m a flying bat keeps above the ground
  hitRadius: 0.5, // m
  chainSpeed: 22, // m/s a fire blast spreads through the swarm
  chainBurstScale: 0.55,
  lightning: { hopTime: 0.11, burstScale: 0.85, trailTime: 0.5 }, // s, scale, s
  poison: {
    sickTime: { min: 0.5, range: 0.5 }, // s before a poisoned bat drops
    cloudMinRadius: 1.5, // m
    cloudMaxRadius: 4, // m
    cloudMargin: 0.8, // m past the farthest bat
    dropBurstScale: 0.45,
    trailTime: 1.6, // s of gas streaming off a falling bat
  },
  trailEvery: { sick: 0.07, fall: 0.06 }, // s between fumes or zaps
  fallGravity: 14, // m/s²
  fallDrag: 1.5, // per second on horizontal speed
  fallPitch: 0.6, // rad a falling bat noses down to
  corpseSlideSlope: 0.45, // rise per run a corpse stops sliding under
  corpseSlideSpeed: 6, // m/s at most
  corpseSlideMax: 8, // s at most
  corpseRestPitch: 0.6, // rad at most along a slope
  corpseClearance: 0.03, // m
  corpseTime: 120, // s a dead bat lies there
  corpseGlintEvery: 0.7, // s
  corpseGlintRadius: 45, // m from Inyo the glint shows within
  corpseGlintLift: 0.35, // m above the corpse
  variety: {
    glideEvery: { min: 2.5, range: 3.5 }, // s
    glideTime: { min: 0.5, range: 0.9 }, // s
  },
  respawnTime: 180, // s
  respawnMinDistance: 35, // m Inyo must be from the roost
  refillRetry: 1, // s before a refill blocked by Inyo tries again
  collectRadius: 2.5, // m
  maxDelta: 0.1, // s
  look: {
    variants: [
      { body: 0x33241c, membrane: 0x9a765e },
      { body: 0x2a2226, membrane: 0x7e6668 },
      { body: 0x3d2a1a, membrane: 0xa8805a },
    ],
    veinColor: 0x5fe6c8,
    eyeColor: 0xff4a26,
    eye: { day: 1.4, night: 6 }, // emissive strength of the eye texels
    eyeSprite: { day: 0.8, night: 3.5 }, // brightness of the glow sprite
    eyeSpriteSize: 0.1, // m tall, twice as wide
    eyeOffset: { forward: 0.07, up: 0.02 }, // m from the head bone
    veinNight: 0,
    rimDay: 0x5a4a44,
    rimNight: 0x3a4660,
    outline: 0x140d12,
    outlineWidth: 0.012, // m
  },
} as const satisfies BatsConfig;
