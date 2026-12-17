import type { ShrineKeysConfig } from '../Types/shrineKeys';

export const SHRINE_KEYS = {
  perRegion: 5,
  pickupRadius: 1.4,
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
      name: 'Lake Key',
      hint: 'Out on the lake',
      memory: 'Lanterns once drifted across this lake at dusk.',
      route: 'boat',
      routeWords: 'out on the lake',
    },
    {
      name: 'Mesa Key',
      hint: 'On the east mesa ledge',
      memory:
        'Someone leapt from this ledge each spring, just to ride the wind.',
      route: 'glide',
      routeWords: 'on the east mesa ledge',
    },
    {
      name: 'Summit Key',
      hint: "Blue's highest peak",
      memory: 'The keepers climbed here to watch the whole forest breathe.',
      route: 'climb',
      routeWords: 'up the highest peak',
    },
    {
      name: 'Beehive Key',
      hint: 'By a beehive on the northwest shore',
      memory: 'The old songs named this place. No one sings them now.',
    },
    {
      name: 'Thicket Key',
      hint: 'In the thickets on the northwest shore',
      memory: 'Smoke from a hearth fire, and bread, and rain on a roof.',
    },
    {
      name: 'Stone Shore Key',
      hint: 'Among the rocks on the south shore',
      memory: 'A path ran here once, worn smooth by many feet.',
    },
    {
      name: 'Bloom Key',
      hint: 'In the flowers on the east shore',
      memory: 'Laughter, somewhere under the pines, a long time ago.',
    },
    {
      name: 'Bluff Key',
      hint: 'Under the bluffs on the far east shore',
      memory: 'A keeper rested here, and carved a mark to find the way back.',
    },
    {
      name: 'Cove Key',
      hint: 'Above a rocky cove in the southeast',
      memory: 'The old songs named this place. No one sings them now.',
    },
    {
      name: 'Hollow Key',
      hint: "In a flowered hollow near the island's middle",
      memory: 'Smoke from a hearth fire, and bread, and rain on a roof.',
    },
    {
      name: 'North Shore Key',
      hint: 'On the northwest shore',
      memory: 'A path ran here once, worn smooth by many feet.',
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
      name: 'Lilywater Key',
      hint: 'By the lily pond north of the Green shrine',
      memory: 'The old songs named this place. No one sings them now.',
    },
    {
      name: 'West Rocks Key',
      hint: 'Among the rocks on the west shore',
      memory: 'Smoke from a hearth fire, and bread, and rain on a roof.',
    },
  ],
  routeToasts: {
    boat: 'This remnant is out on the water.',
    glide: 'This remnant sits on a high ledge.',
    climb: 'This remnant is up high.',
  },
  ringArt: '/assets/icons/key_ring_{region}_{found}.svg',
} as const satisfies ShrineKeysConfig;
