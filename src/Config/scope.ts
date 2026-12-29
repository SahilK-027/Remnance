import type { ScopeConfig } from '../Types/scope';
import { MARKERS } from './mainMap';

export const SCOPE = {
  zoom: { start: 4, min: 2, max: 10, bars: 10, smoothing: 0.2 },
  eyeHeight: 1.35,
  seatDrop: { horse: 0.64, boat: 0.32 },
  minPolar: 0.35,
  maxPolar: 2.6,
  coverIn: 0.12,
  coverOut: 0.22,
  range: 1200,
  rangeEvery: 0.15,
  pickAngle: 0.056, // the reticle brackets' half width
  spotting: {
    angle: 0.15, // how far off the reticle still counts, at the normal view
    minSize: 0.01, // smaller than this in the view is too far to name
    hold: 0.6, // the named one counts as this much closer, so the frame stays on it
    tries: 4, // nearest ones checked for something in the way
    points: 24, // spots checked on each
    slack: 0.5, // share of its radius a spot may sit behind what is drawn, its own body hides the far side
    batchSlack: 0.3, // food, koi, hives and springs are checked at their middle, so they get their whole radius and this much more
    seenShare: 0.25, // spots in view before it is named
    heldShare: 0.12, // and to stay named
  },
  lens: { width: 1536, height: 864 }, // drawing units, the lens viewBox
  frame: {
    samples: 160, // points read from each mesh
    pad: 12, // drawing units, as are the sizes below
    minSize: 52,
    corner: 26,
    labelGap: 12,
    startScale: 1.35,
    easing: 0.28,
    area: { left: 130, top: 236, right: 1406, bottom: 668 },
  },
  subjects: {
    rabbit: { name: 'Rabbit', lift: 0.2, radius: 0.3 },
    heron: { name: 'Heron', lift: 0.6, radius: 0.6 },
    duck: { name: 'Duck', lift: 0.2, radius: 0.48 },
    stag: { name: 'Wild Stag', lift: 1.1, radius: 1.2 },
    doe: { name: 'Wild Doe', lift: 0.8, radius: 0.9 },
    fawn: { name: 'Wild Fawn', lift: 0.5, radius: 0.55 },
    koi: { name: 'Koi', lift: 0, radius: 0.4 },
    bat: { name: 'Bat', lift: 0, radius: 0.5 },
    wolf: { name: 'Wild wolf', lift: 0.7, radius: 1 },
    bonkie: { name: 'Bonkie', lift: 0.9, radius: 1 },
    crab: { name: 'Crab', lift: 0.1, radius: 0.2 },
    turtle: { name: 'Turtle', lift: 0.15, radius: 0.35 },
    beehive: { name: 'Beehive', lift: 0, radius: 0.35 },
    bee: { name: 'Bee', lift: 0, radius: 0.12 },
    butterfly: { name: 'Butterfly', lift: 0, radius: 0.12 },
    firefly: { name: 'Firefly', lift: 0, radius: 0.1 },
    vayu: { name: 'Bald eagle', lift: 0, radius: 1.35 },
    sora: { name: 'White-tailed eagle', lift: 0, radius: 1.35 },
    kage: { name: "Steller's sea eagle", lift: 0, radius: 1.35 },
    mavi: { name: 'Mavi the macaw', lift: 0, radius: 0.35 },
    reva: { name: 'Reva the owl', lift: 0, radius: 0.35 },
    shio: { name: 'Shio the otter', lift: 0.2, radius: 0.45 },
    kiro: { name: 'Kiro the wolf', lift: 0.7, radius: 1 },
    horo: { name: 'Horo the horse', lift: 1.1, radius: 1.2 },
    kuma: { name: 'Kuma the bear', lift: 0.9, radius: 1.2 },
    yuta: { name: 'Yuta', lift: 1.2, radius: 0.8 },
    chest: { name: 'Chest', lift: 0.4, radius: 0.6 },
    boat: { name: 'Boat', lift: 0.3, radius: 1.6 },
    spring: { name: 'Spring', lift: 0.3, radius: 1 },
  },
  food: {
    mushroom: { lift: 0.14, radius: 0.32 },
    pineCone: { lift: 0, radius: 0.18 },
    berries: { lift: 0.04, radius: 0.11 },
    apple: { lift: 0.02, radius: 0.12 },
    coconut: { lift: 0, radius: 0.16 },
  },
  toasts: {
    nothing: 'Nothing to mark here.',
    full: MARKERS.full,
  },
} as const satisfies ScopeConfig;
