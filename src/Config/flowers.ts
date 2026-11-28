import type { FlowersConfig } from '../Types/flowers';

export const FLOWERS = {
  types: [
    { model: 'redFlowerModel', windStrengthMult: 2.5 }, // sway share of the wind angle
    { model: 'yellowFlowerModel', windStrengthMult: 2.5 },
  ],
  activeRadius: 80, // m, clusters nearer than this are drawn
  unloadMargin: 15, // m, unloads past sqrt(activeRadius² + unloadMargin²)
  minMove: 0.5, // m Inyo moves before the next streaming pass
  gridCellSize: 30, // m
  speedToAngle: 0.035, // rad of sway per m/s of wind
} as const satisfies FlowersConfig;
