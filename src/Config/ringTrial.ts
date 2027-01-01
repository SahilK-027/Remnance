import type { RingTrialConfig } from '../Types/ringTrial';

// Fixed for every player. One S from the hilltop over the open field to the
// spire: 8 rings about 22 m apart, bending one way through rings 3 to 5 and back
// through 6 to 8, never more than a 0.5 rad turn between two rings. Two dives
// (rings 3 and 6, each about 2 m under the glide) and 3 m holes make it a little
// hard. Each ring's updraft lifts the glider `lift` m, about what it sinks to the next.
export const RING_TRIAL = {
  region: 1,
  launch: { x: -74, z: -158, yaw: -2.3 }, // the hilltop's edge, facing ring 1
  rings: [
    { x: -90.4, y: 20.5, z: -172.7, yaw: -2.3 },
    { x: -104.7, y: 20.4, z: -191.1, yaw: -2.48 },
    { x: -125.3, y: 18.3, z: -202.2, yaw: -2.07 },
    { x: -149.4, y: 18.1, z: -202.9, yaw: -1.6 },
    { x: -172.7, y: 18, z: -196.4, yaw: -1.3 },
    { x: -193.6, y: 16, z: -189.4, yaw: -1.25 },
    { x: -213.9, y: 16.1, z: -186.5, yaw: -1.43 },
    { x: -236.1, y: 16.1, z: -185.7, yaw: -1.54 },
  ],
  lift: 2, // distance each ring's updraft raises the glider, eased over GLIDER.raiseTime
  updraft: {
    streaks: 14,
    width: 0.07,
    length: [1.2, 2.4],
    speed: [2.2, 3.6],
    spread: 0.85,
    height: 1.6,
    opacity: 0.55,
    color: 0xfff1d6,
  },
  holeRadius: 3,
  catchMargin: 0.1,
  bodyLift: 0.9,
  bob: { height: 0.18, period: 5 },
  take: { time: 0.6, spin: 5, swell: 1.12, glow: 0.9 }, // spin in all, scale, emissive
  returnTime: 0.5,
  glowColor: 0xffc36a,
  cullDistance: 420,
  greet: { near: 9, rearm: 45 }, // from the start where the rules show, and how far away they may show again
  goal: {
    radius: 5,
    below: 1.5, // under the spire's top that still counts as landing on it
    fallenBelow: 4, // more than a jump can climb back
  },
  chest: 'redHoro',
  callLessonDelay: 4, // time after the chest, so the reward cards show first
  areaMargin: 30, // round the course where the glider needs no repacking
} as const satisfies RingTrialConfig;
