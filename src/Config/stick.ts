import type { StickConfig } from '../Types/stick';
import type { SwordSounds } from '../Types/sword';

const ART = '/assets/textures/rewards';

const STICK_SOUNDS: SwordSounds = {
  draw: 'stick_pickup',
  swing: 'stick_swing',
  heavy: 'stick_heavy',
  spin: 'stick_heavy',
  hit: 'stick_hit',
};

export const STICK = {
  levels: [
    {
      need: 1,
      model: 'stickModel',
      wield: {
        seat: {
          position: [0.0104, -0.0427, 0.0476],
          rotation: [-3.1416, -1.5363, -2.7138],
          scale: 0.58,
        },
        power: 0.75, // of the sword, so four cuts beat a wolf instead of three
        shove: 0.75,
        canSpin: false,
        sounds: STICK_SOUNDS,
      },
      push: 'Light',
      card: {
        kicker: 'New weapon',
        name: 'Wooden Stick',
        stat: 'Attack up close',
        text: 'A plain stick from the woods. Good enough to fight wolves.',
        art: `${ART}/reward_stick_1.webp`,
      },
    },
    {
      need: 2,
      model: 'stickBandedModel',
      wield: {
        seat: {
          position: [0.0102, -0.0532, 0.0524],
          rotation: [-3.1416, -1.5363, -2.7138],
          scale: 0.58,
        },
        power: 0.75,
        shove: 1,
        canSpin: false,
        sounds: STICK_SOUNDS,
      },
      push: 'Medium',
      card: {
        kicker: 'Weapon upgrade',
        name: 'Wrapped Stick',
        stat: 'Medium knockback',
        text: 'Now with a cloth grip. It pushes wolves back further.',
        art: `${ART}/reward_stick_2.webp`,
      },
    },
    {
      need: 5,
      model: 'stickClubModel',
      wield: {
        seat: {
          position: [0.0101, -0.0611, 0.056],
          rotation: [-3.1416, -1.5363, -2.7138],
          scale: 0.58,
        },
        power: 0.75,
        shove: 1.3,
        canSpin: false,
        sounds: STICK_SOUNDS,
      },
      push: 'Strong',
      card: {
        kicker: 'Weapon upgrade',
        name: 'Wooden Club',
        stat: 'Strong knockback',
        text: 'Now a club. It pushes wolves back much further.',
        art: `${ART}/reward_stick_3.webp`,
      },
    },
    {
      need: 9,
      model: 'stickBigClubModel',
      wield: {
        seat: {
          position: [0.0099, -0.0717, 0.0608],
          rotation: [-3.1416, -1.5363, -2.7138],
          scale: 0.58,
        },
        power: 1, // three cuts beat a wolf, the same as the sword
        shove: 1.7,
        canSpin: false,
        sounds: STICK_SOUNDS,
      },
      push: 'Very strong',
      card: {
        kicker: 'Weapon upgrade',
        name: 'Great Club',
        stat: 'Very strong knockback',
        text: 'You found every stick. It beats a wolf in 3 hits.',
        art: `${ART}/reward_stick_4.webp`,
      },
    },
  ],
  air: {
    from: 0.4, // height on the model where the air starts, clear of her hand
    to: 0.9,
    lifetime: 0.16,
    opacity: 0.34,
    taper: 0.7, // share of its width the old end loses
    lead: 0.05, // how long before the hit it starts
  },
  ground: {
    spots: [
      // all on bare patches under trees, tall grass would hide a stick
      { id: 'blueStart', region: 0, x: -62, z: 423.5, yaw: 2.4 }, // on the beach, 11 m from where a new game starts
      { id: 'blueShrine', region: 0, x: -68, z: 249, yaw: -0.5 }, // on the way to the bow chest
      { id: 'blueNorth', region: 0, x: -12, z: 328, yaw: 1.7 },
      { id: 'blueEast', region: 0, x: 112, z: 200, yaw: -2.1 },
      { id: 'redNorth', region: 1, x: -26, z: -64, yaw: 0.6 },
      { id: 'redWest', region: 1, x: -336, z: -44, yaw: -1.2 },
      { id: 'redSouth', region: 1, x: -200, z: -172, yaw: 2.9 },
      { id: 'greenWest', region: 2, x: 194, z: -210, yaw: 0.3 },
      { id: 'greenNorth', region: 2, x: 236, z: -18, yaw: -2.7 },
    ],
    scale: 1.25, // 0.87 matches her hand, but looks small lying down
    length: 0.866, // of the model
    lift: 0.036, // half the stick's thickness, a little pressed into the ground
    reach: 1.8,
    faceWithin: 15, // a new game starts looking at a stick this near
    faceAside: 0.28, // and this far left of it, or her body would cover it
    glintRadius: 45,
    glintsAlong: [0.1, 0.5, 0.9], // shares of its length that sparkle
  },
  guide: {
    near: { from: 20, until: 26 }, // the arrow and lesson start this near a stick and go away again past the second
    edge: 0.85, // the lesson waits until the stick is this far inside the screen, 1 is the very edge
    arrow: {
      lift: 0.55,
      within: 260,
      markSize: { hunting: 0.1, locked: 0.2 }, // an enemy's is 0.115
      grow: { from: 9, most: 4 },
    },
    bob: { rise: 0.28, time: 1.1 },
  }, // to any stick near her until she has a weapon
} as const satisfies StickConfig;
