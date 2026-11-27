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
  moss: {
    amount: 0.15, // 0 to 1, how far down from the top the cap reaches
    sharpness: 0.5, // 0 to 1, ragged cap edge
    noiseScale: 2.4, // patch frequency, lower is bigger patches
    detailScale: 2.2, // colour variation frequency
    colorDeep: 0x47661f,
    colorMid: 0x76a234,
    colorBright: 0xafcd55,
  },
} as const satisfies RocksConfig;
