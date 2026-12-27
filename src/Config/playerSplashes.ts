import type { PlayerSplashesConfig } from '../Types/playerSplashes';

export const PLAYER_SPLASHES = {
  step: {
    maxAnkle: 0.06, // ankle height over the water that still has the sole in it
    strength: 0.22,
  },
  plunge: {
    speed: { min: 3, max: 16 },
    strength: { min: 0.7, max: 2 },
  },
  freestyle: {
    hands: ['mixamorigLeftHand', 'mixamorigRightHand'],
    feet: ['mixamorigLeftFoot', 'mixamorigRightFoot'],
    handStrength: 0.35,
    footStrength: 0.14,
    turn: 0.035, // how far a hand or foot sinks from its highest point before it splashes
  },
  carry: 0.35, // share of her speed the drops keep
} as const satisfies PlayerSplashesConfig;
