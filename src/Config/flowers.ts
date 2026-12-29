import type { FlowersConfig } from '../Types/flowers';

export const FLOWERS = {
  types: [
    { model: 'redFlowerModel', windStrengthMult: 2.5 },
    { model: 'yellowFlowerModel', windStrengthMult: 2.5 },
  ],
  activeRadius: 80,
  farRadius: 240, // seen from high up in the boat opening
  unloadMargin: 15,
  minMove: 0.5,
  gridCellSize: 30,
  speedToAngle: 0.035, // rad of sway per m/s of wind
} as const satisfies FlowersConfig;
