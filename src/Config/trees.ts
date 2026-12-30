import type { TreesConfig, TreeTones } from '../Types/trees';

// colors: dark, light, brightest; stops: the tone at which each is reached
const PINE_TONES: TreeTones = {
  spring: {
    leaves: {
      colors: [0x16320f, 0x436618, 0x6d8f2a],
      stops: [0.32, 0.58, 0.86],
    },
    bark: {
      colors: [0x4f331f, 0xa87443, 0xcf9c60],
      stops: [0.16, 0.5, 0.8],
    },
  },
  rain: {
    leaves: {
      colors: [0x15261a, 0x38573a, 0x66845a],
      stops: [0.32, 0.58, 0.86],
    },
    bark: {
      colors: [0x33241a, 0x74523a, 0x957052],
      stops: [0.16, 0.5, 0.8],
    },
  },
  autumn: {
    leaves: {
      colors: [0x8a4a12, 0xdd9326, 0xf6c64a],
      stops: [0.32, 0.58, 0.86],
    },
    bark: {
      colors: [0x4a2c1c, 0x98643a, 0xc08a54],
      stops: [0.16, 0.5, 0.8],
    },
  },
  winter: {
    leaves: {
      colors: [0x5a6b5c, 0x98a594, 0xfbf8f5],
      stops: [0.16, 0.36, 0.48],
    },
    bark: {
      colors: [0x43352c, 0x7c6656, 0xb39f8f],
      stops: [0.16, 0.5, 0.8],
    },
  },
};

export const TREES = {
  crownReach: 10,
  crownHitShare: 0.75,
  crownProbeSize: 32,

  types: [
    {
      models: ['pineTreeModel', 'pineTreeLod1Model', 'pineTreeLod2Model'],
      textures: null,
      bark: null,
      tone: { texture: 'pineTreeToneTexture', seasons: PINE_TONES }, // one grey texture, coloured per season
      bends: null,
      leafEmitter: false,
      crown: 'cone',
      windStrengthMult: 0.25,
    },
    {
      models: ['palmTreeModel', 'palmTreeLod1Model', 'palmTreeLod2Model'],
      textures: {
        spring: 'palmTreeSpringTexture',
        rain: 'palmTreeRainTexture',
        autumn: 'palmTreeAutumnTexture',
        winter: 'palmTreeWinterTexture',
      },
      bark: {
        spring: 'palmBarkDryTexture',
        rain: 'palmBarkWetTexture',
        autumn: 'palmBarkDryTexture',
        winter: 'palmBarkSnowTexture',
      },
      tone: null,
      bends: 'palmBends',
      leafEmitter: false,
      crown: 'tuft',
      windStrengthMult: 0.25,
    },
    {
      models: ['birchTreeModel', 'birchTreeLod1Model', 'birchTreeLod2Model'],
      textures: null,
      bark: null,
      tone: null,
      bends: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
    },
    {
      models: ['appleTreeModel', 'appleTreeLod1Model', 'appleTreeLod2Model'],
      textures: null,
      bark: null,
      tone: null,
      bends: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
    },
    {
      models: ['cherryTreeModel', 'cherryTreeLod1Model', 'cherryTreeLod2Model'],
      textures: null,
      bark: null,
      tone: null,
      bends: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
    },
  ],
  streaming: {
    radiusGround: 240,
    radiusPeak: 500,
    radiusFar: 1200, // every tree the boat opening can see, the ones out of view are not drawn
    revealHeight: [3, 18],
    radiusStep: 20, // radius snaps to this and moves only after a full step of change
    unloadMargin: 20,
    minMove: 0.5,
    cellSize: 250,
  },
  levels: {
    near: 90,
    far: 180,
    hysteresis: 12,
    cullMargin: 8, // distance a visible cluster's sphere grows by, so camera bob can't flicker it
  },
  wind: {
    speedToAngle: 0.025,
  },
  bend: {
    crownFrom: 8.9, // up the straight trunk; from here on the tree moves as one piece
    root: 0.9, // trunk pushed into the ground, so a bent one comes out already leaning
    footHeight: 0.1, // the lowest ring of the trunk is below this
  },
  grow: {
    fadeDrop: 0.4, // the old level is removed once its 0.35 s fade ends
  },
  colliders: {
    fitHeight: 0.5, // up the trunk, where its thickness is taken from, above the roots, which feet may overlap
    halfHeight: 1.2, // unscaled: only the trunk base blocks Inyo
    nearRadius: 30,
    budget: 3, // clusters built per frame, so a glide can't build a ring at once
    friction: 1.2,
    restitution: 0.05,
  },
  levelRings: {
    colors: [0x33dd44, 0xffcc22, 0xff3322], // near, far, peak load radius
    halfWidth: 0.6,
    height: 0.5, // above sea level, not the ground
    opacity: 0.5,
  },
  leafAlphaTest: 0.4, // for leaf cards whose model sets none
  barkAnisotropy: 4,
  toneDetail: {
    leaves: { middle: 0.44, strength: 0.5 },
    bark: { middle: 0.5, strength: 1.25 },
  },
} as const satisfies TreesConfig;
