import * as THREE from 'three';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { SeaWavesSetup, SeaWavesUniforms } from '../../../Types/water';

export default class SeaWaves {
  public readonly uniforms: SeaWavesUniforms; // one set for the water and the beach sand, so a wave runs over both

  public constructor(setup: SeaWavesSetup) {
    const { islandRadius, beachWidth } = TERRAIN;
    const { waveTime, blendWidth } = WATER.sea;
    const inner = islandRadius - beachWidth;
    this.uniforms = {
      uFoamWeb: { value: setup.foamWeb },
      uWaveNoise: { value: setup.noise },
      uShoreSeconds: { value: 0 },
      uWaveTime: { value: waveTime },
      uSeaEdge: {
        value: new THREE.Vector2(inner - beachWidth * blendWidth, inner),
      },
    };
  }

  public update(delta: number): void {
    this.uniforms.uShoreSeconds.value += delta;
  }
}
