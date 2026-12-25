import type { TreesConfig } from '../Types/trees';

export const TREES = {
  crownReach: 10,
  crownHitShare: 0.75,
  crownProbeSize: 32,

  types: [
    {
      models: ['pineTreeModel', 'pineTreeLod1Model', 'pineTreeLod2Model'],
      textures: {
        spring: 'pineTreeSpringTexture',
        rain: 'pineTreeRainTexture',
        autumn: 'pineTreeAutumnTexture',
        winter: 'pineTreeWinterTexture',
      },
      leafEmitter: false,
      crown: 'cone',
      windStrengthMult: 0.25,
      colliderWidth: 0.2,
    },
    {
      models: ['palmTreeModel', 'palmTreeLod1Model', 'palmTreeLod2Model'],
      textures: {
        spring: 'palmTreeSpringTexture',
        rain: 'palmTreeRainTexture',
        autumn: 'palmTreeAutumnTexture',
        winter: 'palmTreeWinterTexture',
      },
      leafEmitter: false,
      crown: 'tuft',
      windStrengthMult: 0.25,
      colliderWidth: 0.5,
    },
    {
      models: ['birchTreeModel', 'birchTreeLod1Model', 'birchTreeLod2Model'],
      textures: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
    {
      models: ['appleTreeModel', 'appleTreeLod1Model', 'appleTreeLod2Model'],
      textures: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
    {
      models: ['cherryTreeModel', 'cherryTreeLod1Model', 'cherryTreeLod2Model'],
      textures: null,
      leafEmitter: true,
      crown: 'round',
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
  ],
  streaming: {
    radiusGround: 240,
    radiusPeak: 500,
    revealHeight: [3, 18],
    radiusStep: 20, // m, radius snaps to this and moves only after a full step of change
    unloadMargin: 20,
    minMove: 0.5,
    cellSize: 250,
  },
  levels: {
    near: 90,
    far: 180,
    hysteresis: 12,
    cullMargin: 8, // m a visible cluster's sphere grows by, so camera bob can't flicker it
  },
  wind: {
    speedToAngle: 0.025,
  },
  grow: {
    fadeDrop: 0.4, // s, the old level is removed once its 0.35 s fade ends
  },
  colliders: {
    halfHeight: 1.2, // m, unscaled: only the trunk base blocks Inyo
    nearRadius: 30,
    budget: 3, // clusters built per frame, so a glide can't build a ring at once
    friction: 1.2,
    restitution: 0.05,
  },
  levelRings: {
    colors: [0x33dd44, 0xffcc22, 0xff3322], // near, far, peak load radius
    halfWidth: 0.6,
    height: 0.5, // m above sea level, not the ground
    opacity: 0.5,
  },
  leafAlphaTest: 0.4, // for leaf cards whose model sets none
} as const satisfies TreesConfig;
