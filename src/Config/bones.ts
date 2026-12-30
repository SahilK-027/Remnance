import type { BonesConfig } from '../Types/bones';

export const BONES = {
  skeletons: [
    {
      name: 'T Rex',
      model: 'tRexBonesModel',
      collider: 'tRexBonesCollider',
    },
    {
      name: 'Dino',
      model: 'dinoBonesModel',
      collider: 'dinoBonesCollider',
    },
    {
      name: 'Sea King',
      model: 'seaKingBonesModel',
      collider: 'seaKingBonesCollider',
    },
  ],
  look: {
    color: 0xe8dcc0,
    stain: 0xb09468,
    cavity: 0x5c4632,
    dirt: 0x5e4b36,
    roughness: 0.7,
    grainScale: 0.35, // stain patches per m, lower is bigger
    aoStrength: 0.9,
    dirtHeight: 1.4,
  },
  visitGap: 4,
  ivyAlphaTest: 0.5,
  colliders: {
    minMove: 0.5,
    friction: 1,
    restitution: 0,
  },
} as const satisfies BonesConfig;
