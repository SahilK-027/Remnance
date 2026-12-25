import type { AssetId } from '../Types/assets';
import type { OutfitConfig, OutfitId } from '../Types/loadout';
import type { WolfCoat } from '../Types/wolves';

const ART = '/assets/textures/rewards';

export const OUTFITS = {
  sunny: { name: "Sunny Field's Inyo", accent: [244, 220, 160], art: null },
  blackmagic: {
    name: 'Black Magic Inyo',
    accent: [180, 140, 255],
    art: `${ART}/reward_outfit_blackmagic.webp`,
  },
  mavi: { name: "Mavi's Inyo", accent: [60, 140, 230], art: null },
  reva: { name: "Reva's Inyo", accent: [214, 190, 140], art: null },
  jungle: {
    name: 'Jungle Inyo',
    accent: [120, 200, 90],
    art: `${ART}/reward_outfit_jungle.webp`,
  },
  kiro: {
    name: "Kiro's Inyo",
    accent: [170, 160, 150],
    art: `${ART}/reward_outfit_kiro.webp`,
  },
  spring: {
    name: 'Spring Inyo',
    accent: [242, 169, 196],
    art: `${ART}/reward_outfit_spring.webp`,
  },
  monsoon: {
    name: 'Monsoon Inyo',
    accent: [90, 160, 210],
    art: `${ART}/reward_outfit_monsoon.webp`,
  },
  autumn: {
    name: 'Autumn Inyo',
    accent: [230, 150, 60],
    art: `${ART}/reward_outfit_autumn.webp`,
  },
  winter: {
    name: 'Winter Inyo',
    accent: [170, 210, 240],
    art: `${ART}/reward_outfit_winter.webp`,
  },
  bloodmoon: {
    name: 'Blood Moon Inyo',
    accent: [214, 72, 64],
    art: `${ART}/reward_outfit_bloodmoon.webp`,
  },
  aurora: {
    name: 'Aurora Inyo',
    accent: [94, 214, 190],
    art: `${ART}/reward_outfit_aurora.webp`,
  },
  trailrider: {
    name: 'Trail Rider Inyo',
    accent: [214, 160, 84],
    art: null,
  },
} as const satisfies Record<OutfitId, OutfitConfig>;

export const OUTFIT_TEXTURES = {
  blackmagic: 'inyoOutfitBlackMagic',
  mavi: 'inyoOutfitMavi',
  reva: 'inyoOutfitReva',
  jungle: 'inyoOutfitJungle',
  spring: 'inyoOutfitSpring',
  monsoon: 'inyoOutfitMonsoon',
  autumn: 'inyoOutfitAutumn',
  winter: 'inyoOutfitWinter',
  bloodmoon: 'inyoOutfitBloodMoon',
  aurora: 'inyoOutfitAurora',
  trailrider: 'inyoOutfitTrailRider',
} as const satisfies Record<Exclude<OutfitId, 'sunny' | 'kiro'>, AssetId>;

export const KIRO_OUTFIT_TEXTURES = {
  brown: 'inyoOutfitKiroBrown',
  grey: 'inyoOutfitKiroGrey',
} as const satisfies Record<WolfCoat, AssetId>;
