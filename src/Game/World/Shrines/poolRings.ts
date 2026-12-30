import * as THREE from 'three';
import { POOL_WATER } from '../../../Config/poolWater';
import { SHRINE_HALL } from '../../../Config/shrines';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import { WATER_FOAM } from '../../../Config/waterFoam';
import { createPoolBed } from '../Water/poolBed';

export function createPoolRings(): Record<string, THREE.IUniform> {
  const { ripples } = WATER;
  const { rings } = POOL_WATER;
  const noiseShare = rings.noiseScale / TERRAIN.width;
  const [originX, , originZ] = SHRINE_HALL.origin;
  const bed = createPoolBed(POOL_WATER.halls.blue);
  return {
    uBedMap: { value: bed.texture },
    uBedArea: {
      value: new THREE.Vector4(
        originX + bed.x,
        originZ + bed.z,
        bed.size,
        POOL_WATER.depthColumn,
      ),
    },
    uRingNoise: {
      value: new THREE.Vector4(
        ripples.noiseScale1 * noiseShare,
        ripples.noiseScale2 * noiseShare,
        ripples.noiseSpeed1,
        ripples.noiseSpeed2,
      ),
    },
    uRingShape: {
      value: new THREE.Vector4(
        ripples.frequency,
        ripples.innerEdge,
        ripples.outerEdge,
        rings.bend,
      ),
    },
    uRingFade: {
      value: new THREE.Vector4(
        ripples.depthFade,
        rings.hallReach,
        ...rings.breakup,
      ),
    },
    uRingMix: {
      value: new THREE.Vector3(
        ripples.noiseMix1,
        ripples.noiseMix2,
        ripples.opacity * ripples.ratio,
      ),
    },
    uRingColor: {
      value: new THREE.Color(WATER_FOAM.color).multiply(
        new THREE.Color(POOL_WATER.hallLight),
      ),
    },
  };
}
