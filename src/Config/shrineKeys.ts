import type { ShrineKeysConfig } from '../Types/shrineKeys';

export const SHRINE_KEYS = {
  perRegion: 3,
  layout: 2, // raise when key ids move, so older saves remap
  legacyIds: [1, 3, -1, 6, 9, -1, 11, 12, -1], // old id by new id, -1 for a key that did not exist
  legacyPerRegion: 5,
  pickupRadius: 1.4,
  skyPickupRadius: 3,
  bodyHeight: 1.6,
  hoverHeight: 0.95,
  waterLift: 0.6,
  bob: 0.14,
  takeTime: 0.6,
  orbScale: 0.55,
  sparkles: 36,
  farGlowFrom: 28,
  fogFloor: 0.2,
  seed: 6143,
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
      name: 'Blue Sky Key',
      hint: 'In the sky above the spring pad',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [-24, 6.9, 39],
      lift: 16, // m above the ground, 16 m over the pad that launches toward it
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
      name: 'Red Sky Key',
      hint: 'In the sky above the spring pad',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [-222, 5.5, -213],
      lift: 21.4, // m above the ground, 18 m over the pad that launches toward it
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
      name: 'Green Sky Key',
      hint: 'In the sky above the spring pad',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [399, 5, 120],
      lift: 22, // m above the ground, 20 m over the pad that launches toward it
    },
  ],
  routeToasts: {
    boat: 'Shrine key nearby, on the water. Use a boat.',
    glide: 'Shrine key nearby, on a high ledge. Glide to it.',
    climb: 'Shrine key nearby, on high ground. Climb up to it.',
    sky: 'Shrine key nearby, up in the sky. Use the spring pad, then glide.',
  },
  skyNoGlider:
    'Shrine key nearby, up in the sky. You need the paraglider to reach it. Find it in a chest.',
  ringArt: '/assets/icons/key_ring_{region}_{found}.svg',
} as const satisfies ShrineKeysConfig;
