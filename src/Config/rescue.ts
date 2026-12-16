import type { RescueConfig } from '../Types/rescue';

export const RESCUE = {
  sampleTime: 1,
  spotCount: 30,
  spotGap: 1.5,
  minJump: 3,
  terrainSlack: 0.35,
  sinkTime: 0.55,
  riseTime: 0.7,
  color: 0xf4dca0,
  stuckTime: 6,
  stuckSpeed: 0.3,
  tipRepeat: 30,
} as const satisfies RescueConfig;
