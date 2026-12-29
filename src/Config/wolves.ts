import type { WolvesConfig } from '../Types/wolves';

export const WOLF_STATE = {
  wander: 0,
  alert: 1,
  stalk: 2,
  circle: 3,
  rush: 4,
  windup: 5,
  lunge: 6,
  recover: 7,
  backstep: 8,
  flinch: 9,
  retreat: 10,
  return: 11,
  prey: 12,
  eat: 13,
  downed: 14,
  dead: 15,
  fade: 16,
  gone: 17,
} as const;

export const WOLVES = {
  length: 2.2,
  irisColor: 0xffbf2e,
  eyeGlow: { day: 0.35, night: 0.7 }, // iris emissive, blends over sunset and sunrise
  edgeColor: 0xffd98a,
  roughness: 0.8,
  eyeRoughness: 0.83,
  clipSpeed: {
    Walk: 1.3,
    Trot: 3,
    Run: 6.5,
    Circle: 2.2,
    AttackLunge: 5,
    BackStep: 1,
  },
  clipSpeedLength: 1.5, // strides grow with size
  bend: {
    fullRate: 2.5,
    ease: 7,
    lookEase: 4,
    maxLook: 1.1,
    bones: [
      { bone: /^Spine_2_04$/, turn: 0.12, look: 0.05 },
      { bone: /^Neck_1_00$/, turn: 0.2, look: 0.4 },
      { bone: /^Head_013$/, turn: 0.14, look: 0.5 },
      { bone: /^Waist_020$/, turn: -0.1, look: 0 },
      { bone: /^Tail_1_031$/, turn: -0.3, look: 0 },
      { bone: /^Tail_2_032$/, turn: -0.22, look: 0 },
    ],
  },
  paws: {
    radius: 42,
    band: 0.012,
    swing: 0.15,
    size: 1,
    minSpeed: 0.5,
    depthWalk: 0.75,
    depthRun: 1,
    referenceLength: 2.2,
  },
  uphill: 0.55,
  uphillFloor: 0.45,
  downhill: 0.15,
  downhillCap: 1.2,
  wild: {
    streaming: {
      activeRadius: 120,
      animationRadius: 50,
      keepMargin: 20,
      switchMargin: 20,
      spawnClear: 140,
    },
    homeRadius: 26,
    patrolPoints: 6,
    leashRadius: 110,
    restTime: { min: 2.5, range: 4.5 },
    walkSpeed: 2.2,
    senseRadius: 42,
    alertAt: 0.3,
    engageAt: 1,
    awareGain: 2.6,
    awareDecay: 0.22,
    roarChance: 0.5,
    engageNear: 13,
    loseRadius: 70,
    lostTime: 8,
    baitTime: 25,
    baitRadius: 24,
    sightBlocked: 0.5,
    night: { sense: 1.25, gain: 1.4 },
    boldRange: 0.7,
    temper: { speed: 0.3, ring: 1.4 }, // how far a bold wolf stalks faster and circles nearer than a shy one
    slyFeint: 0.2,
    slyDodge: 0.3,
    repath: 0.45,
    stalkSpeed: 4,
    creepSpeed: 2.6, // while she looks away
    howlFrom: 20, // the first wolf of a pack to hunt her howls from farther than this
    chaseSpeed: 8.2, // past Inyo's sprint of 7, or 8 with a speed meal, under Horo's gallop of 9
    stalkFlank: { min: 1.6, range: 0.9 },
    circleRadius: { min: 5.5, range: 3 },
    circleSpeed: 3.6,
    circleTime: { min: 1.1, range: 1.3 },
    pauseChance: 0.18,
    watchChance: 0.5, // of standing to watch her instead, once spread out from the pack
    counterChance: { dodge: 0.75, flinch: 0.7 }, // of charging right after a dodge's rest or a stagger
    feintChance: 0.15,
    reRushChance: 0.45,
    windupSpeed: 1.35, // about a 0.9 s tell
    windupJitter: { min: 0.88, range: 0.3 },
    runBite: {
      fleeSpeed: 3,
      tell: 0.45,
      lungeScale: 1.5,
    },
    shotPunish: 0.6,
    weave: 2.4,
    pressure: { perAttack: 0.12, max: 0.4 },
    fakeWindup: 0.16,
    doubleLunge: 0.4,
    quickTell: 0.65,
    nearMiss: { radius: 4, startle: 12, pressure: 2 },
    shore: { time: 14, pace: 7, hold: { min: 1.2, range: 1.2 } },
    prey: {
      range: 80,
      inyoFar: 30,
      fear: 10,
      stalkFrom: 16,
      catch: 1.5,
      giveUp: 14,
      eatTime: { min: 9, range: 5 },
      cooldown: { min: 150, range: 110 },
      senseChase: 0.6,
      senseEat: 0.4,
    },
    pack: {
      offset: 3.2,
      notice: { min: 0.4, range: 0.8, each: 0.6 }, // after the leader, the next wolves look up one by one, each later than the last
      join: { min: 0.3, range: 0.6 },
      look: 0.3, // a follower looks at her at least this long before it moves
      approach: {
        leader: { min: 0.2, range: 0.5 },
        second: { min: 2.3, range: 0.5 },
        others: { min: 1.2, range: 0.7 },
      }, // angle off her front each comes from, the second on the side the leader left free
      attackers: [1, 2, 2, 2], // at once, by how many wolves are left
      attackGap: { onFoot: 1.9, onKuma: 0.2 },
      spread: 2.1, // angle round her that two wolves keep apart, less in a bigger pack
      matesGap: 1.4,
      flee: 0.6,
      guardFlee: 0.25,
      guardCounts: [1, 3, 4], // by region: Blue, Red, Green
      sentryRegion: 0, // its guard keeps the bow chest shut until it is beaten once
    },
    sentry: {
      chest: 'blueBow',
      homeRadius: 7,
      leashRadius: 26,
      senseRadius: 26,
    },
    dens: [
      {
        region: 0,
        x: 262,
        z: 214,
        from: [
          { pack: 3, mate: 0 },
          { pack: 5, mate: 2 },
          { pack: 5, mate: 3 },
        ],
      },
      {
        region: 1,
        x: -182,
        z: -26,
        from: [
          { pack: 4, mate: 0 },
          { pack: 4, mate: 1 },
          { pack: 4, mate: 2 },
        ],
      },
      {
        region: 2,
        x: 346,
        z: 124,
        from: [
          { pack: 5, mate: 0 },
          { pack: 5, mate: 1 },
        ],
      },
    ], // where the guards of a shrine live once it is complete
    denSpots: [
      [0, 0],
      [3.6, -2.4],
      [-2.4, 3.8],
    ], // from the middle of a den, by place in the pack
    rushSpeed: 10, // charge at a target that is not running away
    lungeFrom: 3.4,
    lungeMax: 3.6,
    hitReach: 1,
    damage: 2, // of 6 hearts, three bites down Inyo
    kiroDamage: 1,
    kiroReach: 0.5,
    kiroGap: 1.3,
    kiroBites: 2, // the first staggers it, the second pins it for Inyo's arrow
    chips: { share: 0.1, most: 4, least: 0.06 }, // health bar lost to a far arrow or a bite from Kiro, never enough to kill; least is what a living wolf still shows
    shoveEase: 5,
    toss: {
      time: 0.8, // in the air
      rise: 0.8, // height at the top
      landKeep: 0.4, // share of its speed left to slide with once down
      fallScale: 1.25, // × playback, so the clip lands with the wolf
      standScale: 1.4,
    },
    breakFree: {
      evade: { onFoot: [0.8, 0.6, 0.35, 0.2], onKuma: 0.7, within: 4.2 }, // chance to jump clear of a swing while it closes in, on foot by pack size
      cuts: 2, // in a row stagger it, then it jumps clear and bites back
      within: 1.6, // between two cuts that still count as in a row
      stagger: 0.12, // left of the last stagger before the jump
      time: 0.4,
      speed: 9.5,
      rise: 0.35,
      afterBite: [0.9, 0.6, 0.3, 0], // chance to jump clear and charge again when its bite landed, by pack size
      heavyHits: 1, // a blow this strong also stops a bite, a lighter one only wounds
    },
    kiroPin: { time: 2.5, breakBite: 1, struggle: 0.55 },
    backStep: 1.6,
    backStepTime: 0.8,
    minGap: 1.2,
    avoidPadding: 0.6,
    turn: {
      turnRate: 4.2,
      turnGain: 5,
      turnAccel: 16,
      headingSmooth: 0.12,
      faceScale: 0.8,
      dodgeScale: 1.5,
    },
    scared: {
      tooClose: 7, // she followed it this near
      letGo: 11, // she backed off during its growl
      headStart: 1.5, // it runs before it can turn on her
      patience: 0.4, // she may stay that near
      leashShare: 0.9,
    },
    retreatHp: 1,
    retreatChance: 0.2,
    retreatDistance: { min: 20, range: 8 },
    regroupTime: { min: 2, range: 1.5 },
    hp: 2, // an arrow in the body or a blow from Kuma takes 1, one in the head all, a cut 0.667
    leapBonus: 2, // × damage of a hit during its leap, a light cut does not count
    sureNotice: { within: 22, gain: 2.5 }, // always noticed this near, kept beyond cleanKillRange so an arrow never outranges a wolf
    cleanKillRange: 18,
    grazeAngry: 20,
    grazeFlinchGap: 4,
    dodgeAimTime: 0.35,
    dodgeSpeed: 8,
    dodgeTime: 0.4,
    dodgeCooldown: { min: 1.2, range: 1 },
    dodgeChance: 0.5,
    dodgeRest: { time: 0.5, keep: 0.3 }, // after a dodge it stands and faces her, the opening for a shot; keep is the share of speed it lands with
    aimRadius: 1.3,
    lead: { within: 30, radius: 0.8, time: 0.045 }, // an arrow aimed this near a wolf flies to the wolf's distance, not to the ground behind it; radius in m, wider by its speed × distance × time (s per m), a bit over an arrow's flight
    corpseTime: 25,
    fadeTime: 1.8,
    lootFadeTime: 0.8,
    resumeHold: 1.5, // a wolf stands still when a saved fight resumes
    respawnTime: 300,
    respawnMinDistance: 50,
    waitHours: 12, // half a game day, 5 real minutes, then a hurt wolf nobody tamed gets up; the chest guard stays down
    getUpSpeed: 1.6, // × playback, the clip is 4.3 s
    collectRadius: 3.2,
    limbLift: 0.06,
    lieFastScale: 1.5,
    bleedForward: 0.12,
    flinchLostDistance: 10,
    sizeJitter: 0.05, // wild wolves 2.09 to 2.31 m
    maxDelta: 0.1,
  },
} as const satisfies WolvesConfig;
