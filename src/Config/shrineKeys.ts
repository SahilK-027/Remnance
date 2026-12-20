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
      memory:
        'Someone leapt from this ledge each spring, just to ride the wind.',
      route: 'glide',
      routeWords: 'on the east mesa ledge',
    },
    {
      name: 'Beehive Key',
      hint: 'By a beehive on the northwest shore',
      memory: 'The old songs named this place. No one sings them now.',
    },
    {
      name: 'Blue Sky Key',
      hint: 'In the sky above the spring pad',
      memory: 'Kites flew here once, tied to the shrine with silver thread.',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [-24, 6.9, 39], // spring pad that launches toward it
      lift: 16, // m above the ground, 16 m over the pad that launches toward it
    },
    {
      name: 'Bloom Key',
      hint: 'In the flowers on the east shore',
      memory: 'Laughter, somewhere under the pines, a long time ago.',
    },
    {
      name: 'Hollow Key',
      hint: "In a flowered hollow near the island's middle",
      memory: 'Smoke from a hearth fire, and bread, and rain on a roof.',
    },
    {
      name: 'Red Sky Key',
      hint: 'In the sky above the spring pad',
      memory: 'The wind here carried every wish someone dared to say aloud.',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [-222, 5.5, -213], // spring pad that launches toward it
      lift: 21.4, // m above the ground, 18 m over the pad that launches toward it
    },
    {
      name: 'Lily Pond Key',
      hint: "By the lily pond in the island's middle",
      memory: 'Laughter, somewhere under the pines, a long time ago.',
    },
    {
      name: 'Knoll Key',
      hint: 'On a brushy knoll above the south shore',
      memory: 'A keeper rested here, and carved a mark to find the way back.',
    },
    {
      name: 'Green Sky Key',
      hint: 'In the sky above the spring pad',
      memory: 'Birds circled here at dawn, and someone counted every one.',
      route: 'sky',
      routeWords: 'in the sky above the spring pad',
      pad: [399, 5, 120], // spring pad that launches toward it
      lift: 22, // m above the ground, 20 m over the pad that launches toward it
    },
  ],
  routeToasts: {
    boat: 'This remnant is out on the water.',
    glide: 'This remnant sits on a high ledge.',
    climb: 'This remnant is up high.',
    sky: 'This remnant floats in the sky. Launch from the spring pad and glide.',
  },
  ringArt: '/assets/icons/key_ring_{region}_{found}.svg',
} as const satisfies ShrineKeysConfig;
