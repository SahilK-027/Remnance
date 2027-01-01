import type { PhysicsConfig } from '../Types/physics';

export const PHYSICS = {
  gravity: -20,
  colliderView: {
    color: 0xff6600,
    opacity: 0.7,
  },
  groups: {
    noArrows: 0x0002ffff, // tree trunk and chest boxes, Yuta, Kuma and the fire at their camp: in group 2, touch everything
    arrows: 0xfffffffd, // arrow rays: skip group 2, trunks and chests are tested by their real meshes
  },
  colliderStreaming: {
    radius: 100, // around Inyo, past the longest arrow shot (about 66 m flat, 99 m from 50 m up)
    unloadMargin: 20,
  },
  terrainPatch: {
    size: 16,
    resolution: 16,
    rebuildDistance: 6,
    heightPadding: 0.015,
    lookAhead: 0.4, // share of rebuildDistance the new centre is pushed along the velocity
    friction: 0.2,
  },
} as const satisfies PhysicsConfig;
