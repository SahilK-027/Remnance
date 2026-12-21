import type { HorseConfig, HorseStartConfig } from '../Types/horse';
import { PLAYER } from './player';

export const HORSE_START: HorseStartConfig = {
  isUnlocked: false, // earned from the chest on the ring trial's spire
};

export const HORSE = {
  name: 'Horo',
  scale: 1.5, // Inyo's riding clips hold her legs around him at this size
  interactRadius: 2.5, // m
  seat: [0, 1.614, 0], // m over the feet, where the riding clips sit her in the first idle frame
  seatBone: 'spine1',
  speed: {
    trot: 4.2, // m/s
    gallop: 9, // m/s
    swim: 3, // m/s
    wade: 4, // m/s in water past wadeDepth
    turning: 1.6, // m/s while the heading is far off the wanted one
  },
  stamina: {
    max: PLAYER.stamina.max * 4,
    gallopDrain: PLAYER.stamina.sprintDrain, // per s
    regenDelay: PLAYER.stamina.regenDelay, // s
    regenRate: 30, // per s
    exhaustedRegenScale: PLAYER.stamina.exhaustedRegenScale,
  },
  acceleration: 5, // m/s²
  braking: 9, // m/s²
  turnRate: { slow: 3.2, fast: 1.8 }, // rad/s standing and at full gallop
  turnEase: 8, // 1/s the turn rate follows the steering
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
    rear: { fade: 0.2, exitPhase: 0, beats: [0.82, 0.87] },
    jump: {
      fade: 0.12,
      exitPhase: 0.08,
      beats: [0.14, 0.66, 0.73, 0.84, 0.88],
    },
  },
  prints: {
    band: 0.03, // m over standing height at which a coming hoof counts as down
    size: 1.1, // × the sole measured from the model
    depth: 1, // press, 1 is as deep as Inyo's boots
  },
  dust: { from: 5 }, // m/s, slower hooves raise none
  spray: {
    minDepth: 0.02, // m of water over a hoof
    strength: { min: 0.35, max: 1.3 }, // of the splash, standing to full gallop
    carry: 0.35, // share of his speed the drops keep
    plunge: { strength: 2.2, ahead: 0.9, side: 0.45 }, // splash and m from his centre as he starts to swim
  },
  roam: {
    pause: { min: 2.5, range: 5 }, // s he stands or grazes between moves
    steps: { min: 2.5, range: 4.5 }, // m of one move
    radius: 9, // m from where he was left
    arc: 1.9, // rad either side of his heading he sets off in
    speed: 1.8, // m/s, a brisk walk at the clip's own pace
    creep: 0.6, // m/s, slowest he goes on the last step
    ease: 2.6, // m/s² he sets off and slows down with
    turn: 0.32, // rad, how far ahead of his heading he steers, so he turns slowly
    giveUp: 9, // s for one move
    dryness: 0.1, // m a spot must lie over the water
    waitNear: 3, // m, he stands still for Inyo this close
    faceWithin: 12, // m
    faceChance: 0.35, // of turning to Inyo instead of walking
    look: { within: 9, arc: 1.7 }, // m and rad his head follows Inyo in
    idlePause: { min: 2, range: 5 }, // s between looks and grazing while left alone
    grazeChance: 0.7, // share of idle breaks spent grazing
  },
  rearBraking: 14, // m/s², stops him from a trot as he rears
  jump: {
    minSpeed: 4.9, // m/s, slower than this he rears
    acceleration: 10, // m/s² back to gallop speed when he had slowed for the fence
    distance: 7, // m from takeoff to where he has landed
    runUp: 1, // m a fence must be off his nose
    clears: 1.05, // m, the highest thing he jumps
    maxStep: 1.2, // m the landing may be higher or lower
  },
  walkBelow: 1.9, // m/s
  trotBelow: 5.2, // m/s
  gaitMargin: 0.3, // m/s past a limit before the gait changes back
  fade: 0.25, // s
  idlePause: { min: 6, range: 9 }, // s between looks around under Inyo
  riderRestCycle: 10, // s, length of Inyo's seated idle
  floatDepth: 1.37, // m of the body under water while swimming
  wadeDepth: 0.43, // m
  body: { width: 0.62, height: 1.23, length: 2.36, centre: 1.07 }, // m, box Inyo bumps into on foot
  feetSpan: 0.88, // m from the centre to the front and hind feet
  feetSide: 0.18, // m from the centre line to each foot
  maxLift: 0.18, // m a leg bends to stand on higher ground than the lowest foot
  levelOff: {
    spread: 0.45, // m between his highest and lowest foot past which he will not stand
    delay: 0.35, // s stopped there before he walks off
    speed: 1.4, // m/s
    reach: 6, // m searched for level ground
    giveUp: 6, // s
  },
  call: {
    hintPast: 8, // m from Inyo before the key hint shows
    answerAfter: 0.9, // s between the whistle and his neigh
    reach: 45, // m, farther away he starts from a nearer spot on the same side of Inyo
    seenReach: 66, // m, the same while he is in view, so he does not vanish; about as far as he gallops within the limit
    limit: 12, // s from the whistle he should be with her by
    slowing: 3.6, // s a ride takes over its length at full speed, to set off and to stop
    grace: 1, // s he may run late before he is moved closer
    hurries: 3, // times he may be moved closer for running late
    lostPast: 90, // m from Inyo, farther away he starts over from a nearer spot
    radii: [32, 44, 58, 66, 22], // m from Inyo those spots lie, tried in turn
    nearRadii: [22, 16, 11], // m, the same once he is late or stuck
    seenPast: 65, // m, from here on a spot may be in view
    searches: 30, // path searches one look for such a spot may spend
    goalSnap: 20, // m from Inyo searched for ground he can reach, as when she stands on a ledge
    stopAt: 2.1, // m from her, inside interactRadius
    gallopPast: 11, // m to go, nearer than this he trots
    easeRate: 1.1, // m/s per m to go, slows him over the last steps
    corner: 2.5, // m from a corner of the route at which he turns for the next
    replan: 0.8, // s between looks at where she is now
    stuckAfter: 2.5, // s between progress checks
    avoid: 5, // m round the place he got stuck that his next route keeps clear of
    stuckWithin: 0.8, // m, less than this in between counts as stuck
    moves: 3, // times a stuck horse is moved closer before he gives up
  },
  shore: {
    directions: 24, // headings looked along for dry ground
    step: 3, // m between the places tried along each
    reach: 160, // m
    searches: 3, // path searches one look may spend
    retry: 0.4, // s until he looks again, farther out, after finding none
    rest: 8, // s until he starts over once he has looked everywhere
    speed: 2.7, // m/s, a trot, once his hooves touch the ground
    easeRate: 1.2, // m/s per m to go
  }, // how he leaves deep water on his own
  heightRate: 25, // 1/s the height follows the ground
  settleRate: 12, // 1/s the pitch and lean follow the ground and the turn
  maxPitch: 0.45, // rad the body tips on a slope, the legs take up the rest
  path: {
    nose: 1.45, // m from the centre to the chest and neck
    sides: 0.38, // m to each side ray
    rayHeights: [0.75, 1.55], // m over the feet
    floorNormal: 0.7, // upward share of a surface normal that counts as ground, not a wall
    stepUp: 0.5, // m onto a slab or rock
    sample: 0.8, // m between slope samples ahead
    maxRise: 0.84, // rise over run, 40 degrees, as steep as Inyo walks
    maxDrop: 1, // drop over run, 45 degrees
    bank: { height: 1.2, reach: 4 }, // m over the water and m along it, the steep shores he still walks in and out over
    detours: [0, 0.35, -0.35, 0.75, -0.75], // rad off the heading tried in turn to slip past a blocker
    minClear: 0.15, // m
    seaRadius: 480, // m from the island centre he swims out to
  },
  dismount: { side: 1.1, back: 2.03, maxStep: 0.9 }, // m
  promptAfter: 3, // s standing still under Inyo before the Get off prompt
  animateWithin: 90, // m from Inyo
  startDistance: 4, // m from Inyo when he has no saved spot
  cameraDrop: 0.75, // m the camera target sits lower than for Inyo on foot, as the seat is already high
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
} as const satisfies HorseConfig;
