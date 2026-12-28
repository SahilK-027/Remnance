import type { PlayerSplashesConfig } from '../Types/playerSplashes';

export const PLAYER_SPLASHES = {
  step: {
    maxAnkle: 0.06, // ankle height over the water that still has the sole in it
  },
  plunge: {
    speed: { min: 3, max: 16 },
    size: { min: 1.6, max: 3 },
  },
  freestyle: {
    hands: ['mixamorigLeftHand', 'mixamorigRightHand'],
    feet: ['mixamorigLeftFoot', 'mixamorigRightFoot'],
    turn: 0.035, // how far a hand or foot sinks from its highest point before it splashes
  },
  arm: { elbow: 'mixamorigLeftForeArm', hand: 'mixamorigLeftHand' },
} as const satisfies PlayerSplashesConfig;
