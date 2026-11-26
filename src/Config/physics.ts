import type { PhysicsConfig } from '../Types/physics';

export const PHYSICS = {
  gravity: -20,
  terrainPatch: {
    size: 16, // metres per side of the collider square under each tracked body
    resolution: 16, // cells per side
    rebuildDistance: 6, // metres a body moves from the patch centre before it is rebuilt
    heightPadding: 0.015, // metres the collider sits above the drawn ground
    lookAhead: 0.4, // share of rebuildDistance the new centre is pushed along the velocity
    friction: 0.2,
  },
} as const satisfies PhysicsConfig;
