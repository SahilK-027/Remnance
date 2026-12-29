import type { BonkiesConfig } from '../Types/bonkies';

export const BONKIES: BonkiesConfig = {
  isOn: true, // off: no Bonkies, and the chests at the bones open freely
  nests: [
    {
      chest: 'blueGoldcap',
      wakeWithin: 24,
      rises: [
        { x: 75.5, z: 204.8 },
        { x: 76.8, z: 198.8 },
        { x: 79.1, z: 194.2 },
        { x: 81.6, z: 189.7 },
        { x: 75.1, z: 210.2 },
        { x: 78.6, z: 213.2 },
        { x: 82.1, z: 210.7 },
        { x: 84.6, z: 207.2 },
        { x: 87.1, z: 203.2 },
        { x: 88.6, z: 198.2 },
        { x: 89.1, z: 193.2 },
      ],
    },
    {
      chest: 'redTrailriderOutfit',
      wakeWithin: 24,
      rises: [
        { x: -264.0, z: -214.0 },
        { x: -257.0, z: -213.2 },
        { x: -270.5, z: -212.8 },
        { x: -252.5, z: -211.8 },
        { x: -249.5, z: -207.2 },
        { x: -251.0, z: -204.2 },
        { x: -256.0, z: -202.8 },
        { x: -261.5, z: -201.8 },
        { x: -267.5, z: -202.8 },
        { x: -273.0, z: -203.2 },
        { x: -277.0, z: -210.2 },
      ],
    },
    {
      chest: 'greenGoldcap',
      wakeWithin: 24,
      rises: [
        { x: 359.5, z: -113.0 },
        { x: 345.0, z: -113.5 },
        { x: 345.5, z: -117.0 },
        { x: 349.0, z: -119.0 },
        { x: 346.0, z: -106.0 },
        { x: 349.0, z: -102.0 },
        { x: 352.0, z: -98.5 },
        { x: 360.5, z: -108.5 },
        { x: 362.5, z: -102.0 },
        { x: 359.5, z: -117.5 },
      ],
    },
  ], // all round just outside the bones, the two nearest to Inyo are used
  health: 4.75, // ten cuts with a plain stick, eight with the sword
  headHits: 2.25, // health an arrow to the skull takes, two beat him
  spinHits: 1.5, // least health a spin takes, three beat him
  riseApart: 0.4, // between the first and the second, longer and she beats one before the other is up
  riseGap: 4, // never comes up nearer to Inyo than this
  riseBehind: 8, // a spot behind her counts as this much further away
  riseSpeed: 2.25, // up in two seconds
  digSpeed: 2,
  digRest: 3,
  leash: 30,
  lostAfter: 5,
  climbHeight: 3, // Inyo higher than this over the ground is out of reach, on Horo she is not
  returnHours: 24, // game hours, ten minutes
  returnBeyond: 70,
  alertTime: 0.9,
  speed: { run: 4.2, walk: 1.2, ease: 7, runFrom: 1.8 }, // run is a little faster than her walk, her sprint gets away
  clipSpeed: { walk: 0.945, run: 2.141 },
  turnRate: 5,
  steady: { way: 9, spin: 14, forget: 0.2 }, // how fast his walk and his turning may change, per s; after `forget` without a step he sets off any way at once
  bodyGap: 0.85,
  matesGap: 1.6,
  ring: {
    radius: 4,
    spread: 0.6,
    aside: 0.7, // from the middle of the view to where he waits his turn
    sway: 0.2,
    inView: 1.1, // further round than this he hurries back into the view
    turn: { min: 1.6, range: 1.6 },
    tauntChance: 0.5,
  },
  attackGap: { min: 0.4, range: 0.5 },
  mateWait: 3.5, // while a pet holds one, the other leaves her alone this long between his turns
  turnDelay: 0.15, // longest wait before the one whose turn it is attacks
  smash: {
    clip: 'Attack',
    length: 2,
    aimUntil: 0.6,
    swingAt: 0.86,
    from: 0.958,
    to: 1.083,
    ahead: 1.35,
    radius: 0.8,
    within: 2.1,
    step: 1.4,
    damage: 1,
  },
  claw: {
    clip: 'Swipe',
    length: 1.5,
    aimUntil: 0.4,
    swingAt: 0.54,
    from: 0.625,
    to: 0.792,
    ahead: 0.85,
    radius: 0.75,
    within: 1.6,
    step: 1.2,
    damage: 0.5,
  },
  clawChance: 0.4,
  stagger: {
    most: 2, // on this one he stumbles far back, then answers with a smash
    heavyHits: 1, // a blow this strong also stops an attack, a lighter one only wounds
    memory: 1.8,
    length: 0.5,
    speed: 1.7,
    guard: 2.4,
  },
  shove: { share: 2.2, least: 4, most: 9, steady: 0.25, ease: 7 }, // speeds, a push goes speed / ease far
  shapes: [
    { from: 'Head', to: 'Neck', radius: 0.2, isHead: true },
    { from: 'Chest', to: 'Spine', radius: 0.24, isHead: false },
    { from: 'Hips', to: 'Spine', radius: 0.2, isHead: false },
    { from: 'UpperArmL', to: 'HandL', radius: 0.09, isHead: false },
    { from: 'UpperArmR', to: 'HandR', radius: 0.09, isHead: false },
    { from: 'ThighL', to: 'FootL', radius: 0.11, isHead: false },
    { from: 'ThighR', to: 'FootR', radius: 0.11, isHead: false },
  ],
  bursts: [
    { bone: 'HandL', along: 0, power: 1, width: 0.13, above: 0 },
    { bone: 'HandR', along: 0, power: 0.8, width: 0.13, above: 0 },
    { bone: 'Head', along: 0, power: 1.6, width: 0.3, above: 0 },
    { bone: 'Chest', along: 0, power: 1, width: 0.32, above: 0 },
    { bone: 'FootL', along: 0, power: 0.55, width: 0.13, above: 0.1 },
    { bone: 'FootR', along: 0, power: 0.55, width: 0.13, above: 0.1 },
    { bone: 'ClubR', along: 0.7, power: 0.7, width: 0.12, above: 0 },
  ],
  crumbs: ['Head', 'Chest', 'ForearmL', 'ForearmR', 'Hips', 'ShinR'],
  eyes: {
    spots: [254, 186, 437, 186],
    size: [48, 40],
    textureSize: 1024,
    glow: 1.6,
    cardSize: 0.21,
    wideColor: 0xff5933,
    coreColor: 0xff995f,
    power: { day: 0.22, night: 1 },
    renderOrder: 3,
  },
  shatter: {
    at: 0.42,
    fall: { bounce: 0.32, grip: 0.6 },
    breakAfter: 0.28,
    longest: 0.95,
    skullPush: [0.45, 1.5, 0.32],
    skullSpin: [3.6, 1.5, -4.2],
    clubPush: [-0.1, 1.5, 0.55],
    clubSpin: [2, 2, 3],
    eyesOut: [0.15, 0.45],
  },
  dust: {
    clods: 160,
    haze: 56,
    stones: 576,
    hazeOrder: 2,
    colors: {
      earth: [0x6b4a30, 0x7d583a, 0x563a26, 0x8a6544],
      rock: [0x5a4635, 0x6e6052, 0x463528, 0x857565],
      sand: [0xa98659, 0x8e6c46, 0xc09c6c],
      bone: [0xe8dcc0, 0xd6c6a2, 0xb9a57f],
    },
  },
};
