import type { ForageConfig } from '../Types/forage';

export const FORAGE_KIND = {
  mushroom: 0,
  pineCone: 1,
  berries: 2,
} as const;

export const FORAGE_STATE = {
  ready: 0, // on the ground, or hanging for apples
  falling: 1, // apple knocked loose by an arrow
  gone: 2, // picked, waiting to grow back
} as const;

export const FORAGE = {
  species: [
    'sparkcap',
    'starshroom',
    'duskcap',
    'embercap',
    'skydot',
    'hearthcap',
    'shellcap',
    'frostcap',
    'greencap',
    'lacecap',
    'hushbell',
    'goldcap',
    'sunfire',
  ], // baked species index → model name
  berries: ['red', 'blue', 'purple'], // baked berry index → model name
  scale: {
    mushroom: 0.38,
    pineCone: 0.35,
    berries: 0.2,
    apple: 0.19, // × the apple's baked size
    coconut: 0.26,
    goldcap: 0.5,
  },
  lift: {
    mushroom: 0.02, // m above the ground
    pineCone: 0.12, // rests on its belly
    berries: 0, // placed in the bush at its baked height
    apple: 0.06, // fallen, on its belly
    coconut: 0.12, // lying on its side
  },
  respawn: {
    mushroom: 600, // s, wall clock, survives a reload
    pineCone: 480,
    berries: 720,
    apple: 900,
    coconut: 900,
  },
  activeRadius: 55, // m, spots nearer than this are drawn
  detailNear: 12, // m, closer spots switch to the full-detail model
  detailFar: 14, // m, further spots switch back to the light model
  hideMargin: 10, // m past the active radius before a drawn spot goes
  cellSize: 32, // m, streaming grid
  scanEvery: 0.3, // s between streaming passes
  showBudget: 12, // spots shown per pass in play, the rest next pass
  capacity: 320, // most spots drawn at once
  glintRadius: 32, // m from Inyo pickable spots sparkle within
  reach: 2.2, // m, pick-up distance on the ground plane
  reachHeight: 2.5, // m, pick-up height difference
  hitRadius: {
    apple: 0.45, // m, arrow catch radius
    coconut: 0.32,
  },
  coconutLieTilt: Math.PI / 2 - 0.15, // rad: on its side, tip a little down
  gravity: 14, // m/s² a knocked apple falls with
  fallSpin: 5, // rad/s an apple tumbles while falling
  castShadow: true,
  goldcap: {
    respawnDays: 3, // game days after picking before the land's Goldcap grows again, at its next spot
    pulse: 0.45, // share the glow swells by
    pulseRate: 2, // rad/s
    glow: 0.32, // emissive intensity at rest
    glowColor: '#ffb31a',
    metalness: 0.7,
    moteCount: 28,
    moteColor: '#ffd25a',
    haloSize: 3.2, // m across
    haloLift: 0.03, // m above the ground, the halo lies on the terrain
    haloSegments: 10, // per side, enough to follow a slope
  },
} as const satisfies ForageConfig;
