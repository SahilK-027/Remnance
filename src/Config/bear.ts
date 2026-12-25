import type { MountConfig } from '../Types/mount';
import { HORSE } from './horse';
import { PLAYER } from './player';

export const BEAR_EYES = {
  left: [0.1, 0.67, 0.99], // in the unposed model, before its scale
  right: [-0.061, 0.661, 0.992],
  radius: 0.03,
  color: 0xffbf2e, // matches irisColor of the wolves
  glow: 0.7, // at full night, none by day
} as const;

export const BEAR = {
  ...HORSE, // slopes, shores, routes and calls follow Horo's rules
  name: 'Kuma',
  scale: 1.15,
  ahead: 0.2, // moves the model so he turns about the middle of his feet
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
  seat: [0, 1.4, 0.2],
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
      stride: 1.07,
      minRate: 0.85,
      maxRate: 1.4,
      beats: [0.19, 0.44, 0.69, 0.94],
    },
    trot: {
      stride: 3.55,
      minRate: 0.8,
      maxRate: 1.15,
      beats: [0.07, 0.24, 0.75, 0.89],
    },
    gallop: {
      stride: 4.89,
      minRate: 0.95,
      maxRate: 1.2,
      beats: [0.05, 0.15, 0.49, 0.67],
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
        lock: { within: 2.2, keep: 0, arc: 1.2 }, // measured, like the two below: his first hit lands from here
        shove: 7,
        isToss: false,
      },
      attackTrot: {
        fade: 0.12,
        exitPhase: 0.42, // where the attack clip leaves the trot
        beats: [0.17, 0.24, 0.33, 0.41, 0.67, 0.74, 0.83, 0.91],
        rate: 1,
        strides: 2,
        strike: [0.28, 0.41],
        speed: 4,
        stop: 1.7,
        lock: { within: 2.8, keep: 0.2, arc: 0.7 },
        shove: 7,
        isToss: false,
      },
      attackGallop: {
        fade: 0.12,
        exitPhase: 0,
        beats: [
          0.02, 0.05, 0.16, 0.22, 0.35, 0.38, 0.5, 0.56, 0.68, 0.72, 0.83, 0.89,
        ],
        rate: 1.2,
        strides: 3,
        strike: [0.14, 0.36],
        speed: 7,
        stop: 0, // runs right through
        lock: { within: 4.3, keep: 0.2, arc: 0.4 },
        shove: 6,
        isToss: true, // throws the wolf into the air
      },
    },
    aim: {
      within: 8,
      arc: 1.2,
      close: 2.5,
      keep: 1.5,
      heightGap: 2.5,
      reach: 2.2,
    },
    blow: { ahead: 1, radius: 1.5 },
    body: { half: 0.75, gap: 0.35 }, // wolves stay this far outside him
    immune: 1,
    knockDown: { bites: 6, time: 30, wakeHealth: 2, fade: 0.5 },
    heal: { after: 10, every: 6 }, // one bite at a time
  },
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
  roam: { ...HORSE.roam, speed: 1.3, radius: 3 },
  call: { ...HORSE.call, stopAt: 2.6 },
  follow: {
    startPast: 4.5, // distance from Inyo
    checkEvery: 0.4,
    retryAfter: 4, // wait before he looks for a spot beside her again after finding none
    lost: { past: 18, below: 0.8, after: 1.5 }, // this far from her, or this slow, for so long and he appears beside her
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
  floatDepth: 1,
  body: { width: 0.85, height: 1, length: 2.3, centre: 0.88 },
  feetSpan: 0.57,
  feetSide: 0.28,
  levelOff: { ...HORSE.levelOff, speed: 1.3 },
  path: {
    ...HORSE.path,
    nose: 1.5,
    sides: 0.48,
    rayHeights: [0.65, 1.3],
  },
  dismount: { ...HORSE.dismount, side: 1.25 },
  isCameraSteady: true, // his back moves more than Horo's
  settleRate: 8, // slower than Horo's, as his closer feet tilt him more on the same bump
  cameraDrop: 0.54,
} as const satisfies MountConfig;
