import type { ShrineKeysConfig } from '../Types/shrineKeys';

export const SHRINE_KEYS = {
  perRegion: 4,
  layout: 3, // raise when key ids move, so older saves start with no keys
  pickupRadius: 0.7, // where her body meets the ribbons round the crystal
  skyPickupRadius: 1.5, // from here the crystal flies to her
  flyTime: 0.2,
  flyHeight: 1, // above her feet
  flySize: 0.5, // of its size once it reaches her, so it does not hide her
  bodyHeight: 1.6,
  hoverHeight: 0.95,
  waterLift: 0.6,
  bob: 0.07,
  takeTime: 1.2,
  farGlowFrom: 28,
  fogFloor: 0.2,
  keys: [
    {
      name: 'Mesa Key',
      hint: 'On the east mesa ledge',
      route: 'glide',
      routeWords: 'on the east mesa ledge',
    },
    {
      name: 'Beehive Key',
      hint: 'By a beehive on the northwest shore',
    },
    {
      name: 'Hilltop Key',
      hint: 'On a hilltop northwest of the Blue Shrine',
    },
    {
      name: 'Blue Sky Key',
      hint: 'In the sky above a spring pad',
      route: 'sky',
      routeWords: 'in the sky above a spring pad',
      pad: [-24, 6.9, 39],
      lift: 16, // above the ground, 16 m over the pad that launches toward it
    },
    {
      name: 'Bloom Key',
      hint: 'In the flowers on the east shore',
    },
    {
      name: 'Hollow Key',
      hint: "In a flowered hollow near the island's middle",
    },
    {
      name: 'Foothill Key',
      hint: 'At the foot of a hill, far east of the Red Shrine',
    },
    {
      name: 'Red Sky Key',
      hint: 'In the sky above a spring pad',
      route: 'sky',
      routeWords: 'in the sky above a spring pad',
      pad: [-222, 5.5, -213],
      lift: 21.4, // above the ground, 18 m over the pad that launches toward it
    },
    {
      name: 'Lily Pond Key',
      hint: "By the lily pond in the island's middle",
    },
    {
      name: 'Knoll Key',
      hint: 'On a brushy knoll above the south shore',
    },
    {
      name: 'Woodland Key',
      hint: 'In a small clearing west of the Green Shrine',
    },
    {
      name: 'Green Sky Key',
      hint: 'In the sky above a spring pad',
      route: 'sky',
      routeWords: 'in the sky above a spring pad',
      pad: [399, 5, 120],
      lift: 22, // above the ground, 20 m over the pad that launches toward it
    },
  ],
  routeToasts: {
    boat: 'Shrine key nearby, on the water. Use a boat.',
    glide: 'Shrine key nearby, on a high ledge. Glide to it.',
    climb: 'Shrine key nearby, on high ground. Climb up to it.',
    sky: 'Shrine key in the sky. Use the spring pad, then glide.',
  },
  skyNoGlider: 'Shrine key in the sky. You need the paraglider first.',
  ringArt: '/assets/icons/key_ring_{region}_{found}.svg',
} as const satisfies ShrineKeysConfig;
