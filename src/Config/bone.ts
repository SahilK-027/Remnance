import type { BoneConfig } from '../Types/bone';

export const BONE: BoneConfig = {
  wield: {
    seat: {
      position: [0.0112, 0.0105, 0.0234],
      rotation: [-3.1416, -1.5363, -2.7138],
      scale: 0.48,
    },
    power: 1, // three cuts beat a wolf, the same as the sword
    shove: 1.5,
    pace: 0.85, // heavier than the sword, so its cuts are slower
    canSpin: false,
    sounds: {
      draw: 'stick_pickup',
      swing: 'bonkie_swing',
      heavy: 'bonkie_swing',
      spin: 'bonkie_swing',
      hit: 'stick_hit',
    },
  },
  card: {
    kicker: 'New weapon',
    name: 'Bonkie Bone',
    stat: 'Attack up close',
    text: 'Dropped by a Bonkie. It swings slowly, but it hits hard.',
    art: '/assets/textures/rewards/reward_bone.webp',
  },
  airTo: 0.78, // how far out along the bone its swing stirs the air
  ground: {
    middle: 0.3, // from the grip to the middle of the bone
    reach: 1.8,
    glintRadius: 45,
    glintsAlong: [-0.2, 0.12, 0.42], // from its middle
  },
};
