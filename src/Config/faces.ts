import type { OutfitAsset } from '../Types/loadout';
import type { FaceName, FaceTint } from '../Types/player';

export const FACES = {
  cells: {
    calm: 0,
    halfShut: 1,
    shut: 2,
    attack: 3,
    aim: 4,
    alert: 5,
    surprised: 6,
    hurt: 7,
    tired: 8,
    happy: 9,
  } satisfies Record<FaceName, number>, // place in the faces image, five to a column
  eyesBox: [-0.10887, 1.28795, 0.21874, 0.1162], // left, top, width, height on the unposed model
  mouthBox: [-0.0345, 1.15525, 0.06708, 0.05241],
  blink: {
    every: [2.2, 5.5],
    halfTime: 0.045,
    shutTime: 0.09,
  },
  holdTime: 0.25, // shortest time a face stays, so quick changes never flicker
  happyTime: 1.6, // after eating
  tint: { eyes: [1, 1, 0], glow: null }, // linear, eyes replaces the painted gold, glow leaves only glowing eyes and no mouth
  outfitTints: {
    inyoOutfitBlackMagic: { eyes: [1, 1, 0], glow: [0.48, 0.93, 1] },
    inyoOutfitAurora: { eyes: [0.3, 1.05, 0.5], glow: null },
    inyoOutfitAutumn: { eyes: [1.1, 0.55, 0.16], glow: null },
    inyoOutfitBloodMoon: { eyes: [0.52, 0.38, -0.05], glow: null },
    inyoOutfitJungle: { eyes: [0.42, 1, 0.22], glow: null },
    inyoOutfitKiroBrown: { eyes: [1.6, 1, 0.12], glow: null },
    inyoOutfitKiroGrey: { eyes: [0.2, 0.85, 1.05], glow: null },
    inyoOutfitMavi: { eyes: [-0.1, 0.75, 1.35], glow: null },
    inyoOutfitMonsoon: { eyes: [0.3, 1, 1], glow: null },
    inyoOutfitReva: { eyes: [1.6, 0.78, 0.1], glow: null },
    inyoOutfitSpring: { eyes: [0.65, 0.98, 0.25], glow: null },
    inyoOutfitTrailRider: { eyes: [0.85, 0.47, 0.15], glow: null },
    inyoOutfitWinter: { eyes: [0.1, 1.15, 1.45], glow: null },
  },
} as const satisfies {
  readonly tint: FaceTint;
  readonly outfitTints: Record<OutfitAsset, FaceTint>;
  readonly [key: string]: unknown;
};
