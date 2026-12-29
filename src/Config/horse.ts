import type { MountConfig } from '../Types/mount';
import { PLAYER } from './player';

export const HORSE = {
  name: 'Horo',
  scale: 1.5,
  ahead: 0,
  clips: {
    idle: 'Idle',
    lookAround: 'LookAround',
    graze: 'Graze',
    walk: 'Walk',
    trot: 'Trot',
    gallop: 'Gallop',
    swim: 'Swim',
    rear: 'Rear',
    jump: 'GallopJump',
  },
  interactRadius: 2.5,
  seat: [0, 1.614, 0], // over the feet, where the riding clips sit her in the first idle frame
  seatBone: 'spine1',
  rider: null, // the riding clips already fit him
  speed: {
    trot: 4.2,
    gallop: 9,
    swim: 3,
    wade: 4,
    turning: 1.6,
  },
  stamina: {
    max: PLAYER.stamina.max * 4,
    gallopDrain: PLAYER.stamina.sprintDrain,
    regenDelay: PLAYER.stamina.regenDelay,
    regenRate: 30,
    exhaustedRegenScale: PLAYER.stamina.exhaustedRegenScale,
  },
  acceleration: 5,
  braking: 9,
  turnRate: { slow: 3.2, fast: 1.8 },
  turnEase: 8,
  lean: 0.012, // rad of roll per rad/s of turn and m/s of speed
  gaits: {
    walk: {
      stride: 1.66,
      minRate: 0.85,
      maxRate: 1.2,
      beats: [0.18, 0.46, 0.68, 0.96],
    },
    trot: { stride: 2.63, minRate: 0.85, maxRate: 1.1, beats: [0.0, 0.5] },
    gallop: {
      stride: 5.63,
      minRate: 0.9,
      maxRate: 1.05,
      beats: [0.0, 0.14, 0.29, 0.57],
    },
    swim: { stride: 3, minRate: 0.7, maxRate: 1.1, beats: [] },
  },
  tricks: {
    rear: { fade: 0.2, exitPhase: 0, beats: [0.82, 0.87], braking: 14 },
    jump: {
      fade: 0.12,
      exitPhase: 0.08,
      beats: [0.14, 0.66, 0.73, 0.84, 0.88],
      minSpeed: 4.9,
      acceleration: 10,
      distance: 7,
      runUp: 1,
      clears: 1.05,
      maxStep: 1.2,
    },
  },
  combat: null,
  guard: null,
  aside: { walk: 1.8, hurry: 4.2, within: 25 },
  legs: [
    {
      front: 1,
      left: 1,
      bones: ['humerusL', 'forearmL', 'cannonFL'],
      sole: ['pasternFL'],
    },
    {
      front: 1,
      left: -1,
      bones: ['humerusR', 'forearmR', 'cannonFR'],
      sole: ['pasternFR'],
    },
    {
      front: -1,
      left: 1,
      bones: ['femurL', 'tibiaL', 'cannonHL'],
      sole: ['pasternHL'],
    },
    {
      front: -1,
      left: -1,
      bones: ['femurR', 'tibiaR', 'cannonHR'],
      sole: ['pasternHR'],
    },
  ],
  prints: {
    shape: 'hoof',
    band: 0.03, // over standing height at which a coming hoof counts as down
    size: 1.1, // × the sole measured from the model
    depth: 1, // press, 1 is as deep as Inyo's boots
  },
  dust: { from: 5 },
  foam: 'horo', // entry of WATER_FOAM.swim and wade
  spray: {
    minDepth: 0.02,
    carry: 0.35, // share of his speed the drops keep
    plunge: { size: 1.1, ahead: 0.9, side: 0.45 }, // splash and m from his centre as he starts to swim
  },
  roam: {
    pause: { min: 2.5, range: 5 },
    steps: { min: 2.5, range: 4.5 },
    radius: 9,
    arc: 1.9,
    speed: 1.8,
    creep: 0.6,
    ease: 2.6,
    turn: 0.32, // how far ahead of his heading he steers, so he turns slowly
    giveUp: 9,
    dryness: 0.1,
    waitNear: 3,
    faceWithin: 12,
    faceChance: 0.35, // of turning to Inyo instead of walking
    look: { within: 9, arc: 1.7 }, // distance and angle his head follows Inyo in
    idlePause: { min: 2, range: 5 },
  },
  follow: null,
  walkBelow: 1.9,
  startsInTrot: false,
  trotBelow: 5.2,
  gaitMargin: 0.3,
  fade: 0.25,
  breakFade: 0.25,
  breaks: {
    alone: [
      { clip: 'graze', share: 0.7 },
      { clip: 'lookAround', share: 0.3 },
    ],
    ridden: [{ clip: 'lookAround', share: 1 }],
  },
  idlePause: { min: 6, range: 9 }, // time between looks around under Inyo
  riderRestCycle: 10, // length of Inyo's seated idle
  floatDepth: 1.37,
  wadeDepth: 0.43,
  body: { width: 0.62, height: 1.23, length: 2.36, centre: 1.07 },
  feetSpan: 0.88,
  feetSide: 0.18,
  maxLift: 0.18,
  levelOff: {
    spread: 0.45,
    delay: 0.35,
    speed: 1.4,
    reach: 6,
    giveUp: 6,
  },
  call: {
    hintPast: 8,
    answerAfter: 0.9,
    reach: 45,
    seenReach: 66, // the same while he is in view, so he does not vanish; about as far as he gallops within the limit
    limit: 12,
    slowing: 3.6, // time a ride takes over its length at full speed, to set off and to stop
    grace: 1, // time he may run late before he is moved closer
    hurries: 3, // times he may be moved closer for running late
    lostPast: 90, // from Inyo, farther away he starts over from a nearer spot
    radii: [32, 44, 58, 66, 22], // from Inyo those spots lie, tried in turn
    nearRadii: [22, 16, 11], // the same once he is late or stuck
    seenPast: 65,
    searches: 30,
    goalSnap: 20,
    stopAt: 2.1,
    gallopPast: 11,
    easeRate: 1.1, // m/s per m to go, slows him over the last steps
    corner: 2.5, // from a corner of the route at which he turns for the next
    replan: 0.8, // time between looks at where she is now
    stuckAfter: 2.5, // time between progress checks
    avoid: 5, // round the place he got stuck that his next route keeps clear of
    stuckWithin: 0.8, // less than this in between counts as stuck
    moves: 3, // times a stuck horse is moved closer before he gives up
  },
  shore: {
    directions: 24, // headings looked along for dry ground
    step: 3,
    reach: 160,
    searches: 3,
    retry: 0.4,
    rest: 8,
    speed: 2.7,
    easeRate: 1.2,
  },
  heightRate: 25,
  settleRate: 12,
  maxPitch: 0.45, // angle the body tips on a slope, the legs take up the rest
  path: {
    nose: 1.45,
    sides: 0.38,
    rayHeights: [0.75, 1.55],
    floorNormal: 0.7, // upward share of a surface normal that counts as ground, not a wall
    stepUp: 0.5,
    sample: 0.8,
    maxRise: 0.84, // rise over run, 40 degrees, as steep as Inyo walks
    maxDrop: 1, // drop over run, 45 degrees
    bank: { height: 1.2, reach: 4 }, // over the water and along it, the steep shores he still walks in and out over
    detours: [0, 0.35, -0.35, 0.75, -0.75], // off the heading tried in turn to slip past a blocker
    minClear: 0.15,
    seaRadius: 480,
  },
  dismount: { side: 1.1, back: 2.03, maxStep: 0.9 },
  promptAfter: 3,
  animateWithin: 90,
  startDistance: 4,
  isCameraSteady: false, // the camera leaves out how the clips move the seat
  cameraDrop: 0.75, // distance the camera target sits lower than for Inyo on foot, as the seat is already high
  bend: {
    fullRate: 1.8,
    ease: 6,
    lookEase: 2.5,
    maxLook: 0.8,
    bones: [
      { bone: /^neck1/, turn: 0.2, look: 0.25 },
      { bone: /^neck2/, turn: 0.14, look: 0.35 },
      { bone: /^head/, turn: 0.1, look: 0.4 },
      { bone: /^tail1/, turn: -0.12, look: 0 },
      { bone: /^tail3/, turn: -0.1, look: 0 },
    ],
  },
} as const satisfies MountConfig;
