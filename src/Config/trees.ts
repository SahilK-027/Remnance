import type { TreesConfig } from '../Types/trees';

export const TREES = {
  types: [
    {
      models: ['pineTreeModel', 'pineTreeLod1Model', 'pineTreeLod2Model'],
      texture: 'pineTreeTexture',
      leafEmitter: false,
      windStrengthMult: 0.25, // sway share of the wind angle
      colliderWidth: 0.2, // trunk half width per unit of scale
    },
    {
      models: ['palmTreeModel', 'palmTreeLod1Model', 'palmTreeLod2Model'],
      texture: 'palmTreeTexture',
      leafEmitter: false,
      windStrengthMult: 0.25,
      colliderWidth: 0.5,
    },
    {
      models: ['birchTreeModel', 'birchTreeLod1Model', 'birchTreeLod2Model'],
      texture: null,
      leafEmitter: true,
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
    {
      models: ['appleTreeModel', 'appleTreeLod1Model', 'appleTreeLod2Model'],
      texture: null,
      leafEmitter: true,
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
    {
      models: ['cherryTreeModel', 'cherryTreeLod1Model', 'cherryTreeLod2Model'],
      texture: null,
      leafEmitter: true,
      windStrengthMult: 0.35,
      colliderWidth: 0.08,
    },
  ],
  streaming: {
    radiusGround: 240, // m, clusters load when their centre is this close
    radiusPeak: 500, // m, load radius once Inyo is high up
    revealHeight: [3, 18], // m of Inyo's height where the radius starts and stops growing
    radiusStep: 20, // m, radius snaps to this and moves only after a full step of change
    unloadMargin: 20, // m, unloads past sqrt(radius² + unloadMargin²)
    minMove: 0.5, // m before the next pass
    cellSize: 250, // m, half the peak radius
  },
  levels: {
    near: 90, // m, full detail inside
    far: 180, // m, far detail outside, mid detail between
    hysteresis: 12, // m past a boundary before a cluster switches back
    cullMargin: 8, // m a visible cluster's sphere grows by, so camera bob can't flicker it
  },
  wind: {
    speed: 6, // m/s
    direction: [-Math.SQRT1_2, Math.SQRT1_2], // x, z, normalised
    speedToAngle: 0.025, // rad of sway per m/s
    timeWrap: 200 * Math.PI, // s, keeps sin() precise; a multiple of every wave
  },
  grow: {
    fadeDrop: 0.4, // s, the old level is removed once its 0.35 s fade ends
  },
  colliders: {
    halfHeight: 1.2, // m, unscaled: only the trunk base blocks Inyo
    radius: 100, // m, past the longest arrow shot (about 66 m flat, 99 m from 50 m up)
    unloadMargin: 20, // m past the radius before colliders go
    nearRadius: 30, // m, clusters this close skip the budget
    budget: 3, // clusters built per frame, so a glide can't build a ring at once
    friction: 1.2,
    restitution: 0.05,
    viewColor: 0xff6600,
    viewOpacity: 0.7,
  },
  levelRings: {
    colors: [0x33dd44, 0xffcc22, 0xff3322], // near, far, peak load radius
    halfWidth: 0.6, // m
    height: 0.5, // m above sea level, not the ground
    opacity: 0.5,
  },
  leafAlphaTest: 0.4, // for leaf cards whose model sets none
} as const satisfies TreesConfig;
