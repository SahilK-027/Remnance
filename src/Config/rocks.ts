import type { RocksConfig } from '../Types/rocks';

export const ROCKS = {
  models: [
    'rock1Model',
    'rock2Model',
    'rock3Model',
    'rock4Model',
    'rock5Model',
  ],
  scatter: {
    activeRadius: 80, // m
    unloadMargin: 15, // m, unloads past sqrt(activeRadius² + unloadMargin²)
    minMove: 0.5, // m before the next pass
  },
  colliders: {
    cellSize: 20, // m, grid cell for finding rocks in range
    nearRadius: 15, // m, rocks this close skip the budget
    budget: 8, // hulls built per frame, so a glide can't build a ring at once
    friction: 1.2,
    restitution: 0.05,
    fallbackRadius: 0.5, // share of scale, ball radius when the hull fails
  },
  moss: {
    amount: 0.15, // 0 to 1, how far down from the top the cap reaches
    sharpness: 0.5, // 0 to 1, ragged cap edge
    noiseScale: 2.4, // patch frequency, lower is bigger patches
    detailScale: 2.2, // colour variation frequency
    colorDeep: 0x47661f,
    colorMid: 0x76a234,
    colorBright: 0xafcd55,
    season: {
      spring: { tint: [1, 1, 1], ice: 0 },
      rain: { tint: [0.62, 0.8, 0.6], ice: 0 },
      autumn: { tint: [1.4, 1.05, 0.45], ice: 0 },
      winter: { tint: [0.9, 0.95, 1], ice: 1 }, // ice 0 to 1 freezes the moss toward white
    },
  },
} as const satisfies RocksConfig;
