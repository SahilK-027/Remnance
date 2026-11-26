import type { PlayerConfig } from '../Types/player';

export const PLAYER = {
  radius: 0.27, // m, capsule radius
  height: 1.5, // m, capsule height from feet to top
  walkSpeed: 4, // m/s
  sprintMultiplier: 1.75,
  turnSpeed: 25, // rad/s toward the move direction
  linearDamping: 0.1,
  friction: 0.2,
  density: 1,
  maxStepHeight: 0.6, // m, feet within twice this of the ground count as near it
  color: 0xd9b48f,
} as const satisfies PlayerConfig;
