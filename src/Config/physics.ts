import type { PhysicsConfig } from '../Types/physics';

export const PHYSICS = {
  gravity: -20,
  colliderView: {
    color: 0xff6600,
    opacity: 0.7,
  },
  groups: {
    trees: 0x0002ffff, // tree trunk boxes: in group 2, touch everything
    skipTrees: 0xfffffffd, // rays that test real trunk meshes instead of the boxes
  },
  colliderStreaming: {
    radius: 100, // m around Inyo, past the longest arrow shot (about 66 m flat, 99 m from 50 m up)
    unloadMargin: 20, // m past the radius before a collider goes
  },
  terrainPatch: {
    size: 16, // metres per side of the collider square under each tracked body
    resolution: 16, // cells per side
    rebuildDistance: 6, // metres a body moves from the patch centre before it is rebuilt
    heightPadding: 0.015, // metres the collider sits above the drawn ground
    lookAhead: 0.4, // share of rebuildDistance the new centre is pushed along the velocity
    friction: 0.2,
  },
} as const satisfies PhysicsConfig;
