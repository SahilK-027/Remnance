import type { MountConfig } from '../Types/mount';
import { HORSE } from './horse';
import { PLAYER } from './player';

export const BEAR_EYES = {
  left: [0.082, 0.885, 1.2], // in the unposed model, before its scale
  right: [-0.082, 0.885, 1.2],
  radius: 0.03,
  color: 0xffbf2e, // matches irisColor of the wolves
  glow: 0.7, // at full night, none by day
} as const;

export const BEAR = {
  ...HORSE, // slopes, shores, routes and calls follow Horo's rules
  name: 'Kuma',
  scale: 1.12,
  ahead: 0.08, // moves the model so he turns about the middle of his feet
  clips: {
    idle: 'Idle',
    sit: 'Sit',
    graze: 'Eat',
    walk: 'Walk',
    trot: 'Trot',
    gallop: 'Run',
    swim: 'Swim',
    attackStand: 'StandAttack',
    attackTrot: 'AttackTrot',
    attackGallop: 'AttackRun',
    knockDown: 'KnockDown',
  },
  seat: [0, 1.39, 0.02],
  rider: {
    legSpread: 0.17, // each leg, past the riding clips made for Horo
    hands: [0.15, 0.09, 0.07], // left wrist across, over and ahead of the seat, on her lap
    handTilt: 0.44, // fingers down along her thigh
  },
  speed: {
    trot: 4,
    gallop: 7,
    swim: 3,
    wade: 3.6,
    turning: 1.4,
  },
  acceleration: 8,
  stamina: { ...HORSE.stamina, max: PLAYER.stamina.max },
  gaits: {
    walk: {
      stride: 1.02,
      minRate: 0.85,
      maxRate: 1.4,
      beats: [0.26, 0.48, 0.76, 0.98],
    },
    trot: {
      stride: 3.5,
      minRate: 0.8,
      maxRate: 1.15,
      beats: [0.08, 0.64, 0.75, 0.92],
    },
    gallop: {
      stride: 4.74,
      minRate: 0.95,
      maxRate: 1.2,
      beats: [0.35, 0.53, 0.96, 0.99],
    },
    swim: { stride: 3, minRate: 0.7, maxRate: 1.1, beats: [] },
  },
  tricks: null,
  combat: {
    attacks: {
      attackStand: {
        fade: 0.12,
        exitPhase: 0,
        beats: [0.7, 0.74],
        rate: 1.15,
        strides: 1,
        strike: [0.4, 0.5],
        speed: 0,
        stop: 0,
        aimWithin: 3.5,
        lock: { within: 2.2, keep: 0, arc: 1.2 }, // measured, like the two below: his first hit lands from here
        shove: 7,
        isToss: false,
      },
      attackTrot: {
        fade: 0.12,
        exitPhase: 0,
        beats: [0.04, 0.3, 0.56, 0.61, 0.85, 0.89, 0.96],
        rate: 1,
        strides: 2,
        strike: [0.46, 0.56],
        speed: 4,
        stop: 1.85,
        aimWithin: 4.5,
        lock: { within: 3.4, keep: 0.2, arc: 0.7 },
        shove: 7,
        isToss: false,
      },
      attackGallop: {
        fade: 0.12,
        exitPhase: 0,
        beats: [0.14, 0.21, 0.52, 0.55, 0.74, 0.81, 0.98],
        rate: 1.2,
        strides: 2,
        strike: [0.44, 0.53],
        speed: 7,
        stop: 1.2, // slows beside a close wolf, or he would run past it before his paw comes down
        aimWithin: 8,
        lock: { within: 5, keep: 0.2, arc: 0.4 },
        shove: 6,
        isToss: true, // throws the wolf into the air
      },
    },
    aim: {
      arc: 1.2,
      close: 2.5,
      keep: 1.5,
      heightGap: 2.5,
      reach: 2.2,
    },
    blow: { ahead: 1, radius: 1.5 },
    body: { half: 0.8, gap: 0.35 }, // wolves stay this far outside him
    wolfHits: 0.667, // three blows for a wolf
    immune: 1,
    knockDown: { bites: 6, time: 30, wakeHealth: 2, fade: 0.5 },
    heal: { after: 10, every: 6 }, // one bite at a time
  },
  guard: {
    nearHer: 7, // an enemy may come this close before he goes for it
    nearHim: 4,
    keep: 2, // farther before he lets one go
    leash: 14, // of Inyo
    rest: 2.5, // between his blows
    runFrom: 5, // nearer than this he trots
    patience: 4, // after one enemy without a blow
  },
  aside: null,
  legs: [
    {
      front: 1,
      left: 1,
      bones: ['upperarmL', 'forearmL', 'handL'],
      sole: ['handL', 'fingersL'],
    },
    {
      front: 1,
      left: -1,
      bones: ['upperarmR', 'forearmR', 'handR'],
      sole: ['handR', 'fingersR'],
    },
    {
      front: -1,
      left: 1,
      bones: ['thighL', 'shinL', 'footL'],
      sole: ['footL', 'toesL'],
    },
    {
      front: -1,
      left: -1,
      bones: ['thighR', 'shinR', 'footR'],
      sole: ['footR', 'toesR'],
    },
  ],
  prints: { ...HORSE.prints, shape: 'paw', size: 1 },
  foam: 'kuma',
  roam: { ...HORSE.roam, speed: 1.3, radius: 3 },
  call: { ...HORSE.call, stopAt: 2.6 },
  follow: {
    startPast: 4.5, // distance from Inyo
    checkEvery: 0.4,
    retryAfter: 4, // wait before he looks for a spot beside her again after finding none
    lost: { past: 18, below: 0.8, after: 1.5, height: 3, heightFor: 5 }, // this far from her, or this slow, for so long and he appears beside her; the same this far above or below her
    warpPast: 32, // farther away he appears beside her at once
    slot: { side: 2.2, back: 2.6 }, // to her side, or behind her where there is no room beside
    paceWithin: 10,
    promptAfter: 1, // how long she stands still before the ride prompt shows
    speed: 10, // Inyo sprints about 7, food can make her quicker
    acceleration: 12,
  },
  walkBelow: 1.7,
  startsInTrot: true,
  trotBelow: 5,
  breakFade: 0.7,
  breaks: {
    alone: [
      { clip: 'graze', share: 0.5 },
      { clip: 'sit', share: 0.5 },
    ],
    ridden: [],
  },
  floatDepth: 1.03, // the water line at his shoulders
  body: { width: 0.9, height: 1, length: 2.4, centre: 0.88 },
  feetSpan: 0.6,
  feetSide: 0.29,
  levelOff: { ...HORSE.levelOff, speed: 1.3 },
  path: {
    ...HORSE.path,
    nose: 1.6,
    sides: 0.5,
    rayHeights: [0.65, 1.3],
  },
  dismount: { ...HORSE.dismount, side: 1.25 },
  isCameraSteady: true, // his back moves more than Horo's
  settleRate: 8, // slower than Horo's, as his closer feet tilt him more on the same bump
  cameraDrop: 0.54,
} as const satisfies MountConfig;
