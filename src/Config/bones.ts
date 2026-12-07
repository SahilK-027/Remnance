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
    color: 0xe8dcc0, // clean ivory
    stain: 0xb09468, // aged ochre patches
    cavity: 0x5c4632, // brown in creases, from the baked occlusion
    dirt: 0x5e4b36, // soil creeping up from the ground
    roughness: 0.7, // soft sheen on weathered bone, not wet
    grainScale: 0.35, // stain patches per m, lower is bigger
    aoStrength: 0.9, // 0 to 1, how much the baked occlusion darkens and browns
    dirtHeight: 1.4, // m above the base the soil reaches on average
  },
  visitGap: 4, // m beside the ribcage where a debug visit lands
  colliders: {
    minMove: 0.5, // m before the next streaming pass
    friction: 1,
    restitution: 0,
  },
} as const satisfies BonesConfig;
