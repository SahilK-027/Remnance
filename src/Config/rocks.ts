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
} as const satisfies RocksConfig;
