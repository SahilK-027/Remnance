import type {
  ItemTagConfig,
  PickupDissolveConfig,
  PickupGlintConfig,
} from '../Types/pickups';

export const PICKUP_DISSOLVE = {
  duration: 0.8,
  edgeColor: '#ffd98a',
  noiseScale: 18,
  ragged: 0.06,
  edgeWidth: 0.04, // m of glowing edge above the cut
  edgeGlow: 2.2,
  flashGlow: 0.35,
} as const satisfies PickupDissolveConfig;

export const PICKUP_GLINT = {
  every: 0.7,
  radius: 45,
  lift: 0.3,
  count: 3,
} as const satisfies PickupGlintConfig;

export const ITEM_TAG = {
  within: 5,
  heightGap: 3,
  lift: 0.32, // above the item
  height: 0.04, // of the tag with its pointer, seen 1 m away and kept that size on screen at any distance
  fadeRate: 6,
  pixels: [512, 104],
  font: '700 54px "Fira Sans", "Segoe UI", sans-serif',
  padding: 26,
  pointer: 16,
  radius: 12,
  colors: {
    plate: 'rgba(20, 22, 28, 0.55)',
    known: '#efe7d6',
    unknown: '#f4dca0',
  },
  renderOrder: 20,
  unknown: '???', // instead of the name until the first one is picked up
  stick: 'Stick',
  bone: 'Bonkie Bone',
} as const satisfies ItemTagConfig;
