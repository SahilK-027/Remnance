import type { HurdleTrialConfig } from '../Types/hurdleTrial';

// Ten hurdles on an 86 by 68 m field cleared of trees, at least 15 m apart,
// jumped in any order and from either side. They stand so that one order is
// clearly best (24 s ridden perfectly, no turn past about 120 degrees); the next
// few need 25 to 27 s, and riding to the nearest hurdle each time about 32 s.
// Checked by simulating Horo's speed, turning and stamina over about 6,000
// orders.
export const HURDLE_TRIAL = {
  timeLimit: 50, // s
  urgentUnder: 10, // s left
  countdown: 3, // s
  restartAfter: 1.5, // s into a run before the restart key works
  answerAfter: 0.5, // s the result shows before a key answers it
  fade: 0.3, // s to dark and back on a retry
  start: { x: 131.7, z: 9.8, yaw: -1.83, radius: 5 }, // the gate, facing the field
  flag: { x: 57.3, z: -10.1, yaw: -1.83 }, // marks the chest
  hurdles: [
    { x: 73.1, z: 4.6, yaw: 2.67 },
    { x: 94.7, z: 7.6, yaw: 2.78 },
    { x: 96.8, z: 24.4, yaw: -2.51 },
    { x: 93.7, z: -11.3, yaw: -2.3 },
    { x: 112.2, z: 27, yaw: 2.11 },
    { x: 110, z: -10.6, yaw: 2.53 },
    { x: 78.1, z: -10.8, yaw: 2.78 },
    { x: 113.9, z: 11.6, yaw: -2.59 },
    { x: 58.3, z: 9.4, yaw: -2.35 },
    { x: 125.6, z: -9, yaw: -2.73 },
  ],
  bar: { halfWidth: 1.95, top: 0.82, halfDepth: 0.09 }, // m, under HORSE.jump.clears
  post: { offset: 1.63, halfWidth: 0.24, halfHeight: 1, halfDepth: 0.24 }, // m
  gatePost: { offset: 3.1, halfWidth: 0.34, halfHeight: 2.5, halfDepth: 0.34 }, // m
  pole: { radius: 0.3, halfHeight: 2.4 }, // m
  sink: 0.04, // m into the ground so no foot floats on a bump
  gap: 1.5, // m either side of the bar's middle that count as over it
  navRadius: 1.1, // m round three points of the bar animals and a called Horo keep off
  clear: { flash: 1.6, hold: 0.32, ease: 3 }, // emissive as he clears it, emissive it keeps, 1/s between them
  clearColor: 0xffb52e,
  gilding: 0.85, // share of a cleared hurdle's paint that turns gold
  wave: { size: 0.22, rate: 4.2, folds: 5.5 }, // m at the flag's tip, rad/s, rad along the cloth
  guideNear: 22, // m from the gate where the goal and the prompts show
  areaMargin: 14, // m round the course she may ride out before the run fails
  cullDistance: 320, // m
  plate: {
    size: 512, // px of the cloth's canvas
    stretch: 1.69, // cloth width over height, as its texture is square
    middle: 0.37,
    halfWidth: 0.31,
    halfHeight: 0.34,
    border: 10, // px
    title: 'BEST',
    titleY: -0.55, // text heights in half plate heights from its middle
    timeY: 0.58,
    font: '400 70px Remnant',
    timeFont: '400 164px Remnant',
    colors: { ground: '#1f6f68', edge: '#f4dca0', time: '#fff4dc' },
  }, // best time on the flag, in shares of the cloth
  chest: 'greenVenom', // the sealed chest under the flag this trial opens
} as const satisfies HurdleTrialConfig;
