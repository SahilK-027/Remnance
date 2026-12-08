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
  themed: [
    {
      name: 'Lake Key',
      memory: 'Lanterns once drifted across this lake at dusk.',
      route: 'boat',
      routeWords: 'needs a boat, one waits on the shore',
    },
    {
      name: 'Glider Key',
      memory:
        'Someone leapt from this ledge each spring, just to ride the wind.',
      route: 'glide',
      routeWords: 'glide to the west mesa ledge',
    },
    {
      name: 'Summit Key',
      memory: 'The keepers climbed here to watch the whole forest breathe.',
      route: 'climb',
      routeWords: 'up the highest peak',
    },
  ],
  memories: [
    'A path ran here once, worn smooth by many feet.',
    'Laughter, somewhere under the pines, a long time ago.',
    'A keeper rested here, and carved a mark to find the way back.',
    'The old songs named this place. No one sings them now.',
    'Smoke from a hearth fire, and bread, and rain on a roof.',
  ],
  routeToasts: {
    boat: 'This remnant needs a boat. Look for one on the shore.',
    glide: 'This remnant needs the glider. Jump from somewhere high.',
    climb: 'This remnant is up high. Climb to reach it.',
  },
  ringArt: '/assets/icons/key_ring_{region}_{found}.svg',
} as const satisfies ShrineKeysConfig;
