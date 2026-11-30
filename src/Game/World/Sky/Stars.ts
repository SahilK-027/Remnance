import * as THREE from 'three';
import { SKY } from '../../../Config/sky';
import type { SunTiming } from '../../../Types/dayNight';
import { nightFade } from './nightFade';

export interface StarsUniforms {
  readonly uStarsDensity: THREE.IUniform<number>;
  readonly uStarsBrightness: THREE.IUniform<number>;
  readonly uStarsTwinkleSpeed: THREE.IUniform<number>;
  readonly uStarsTwinkleAmount: THREE.IUniform<number>;
  readonly uStarsColor: THREE.IUniform<THREE.Color>;
  readonly uStarsOpacity: THREE.IUniform<number>;
}

export default class Stars {
  public readonly uniforms: StarsUniforms;

  public constructor() {
    this.uniforms = {
      uStarsDensity: { value: 0 },
      uStarsBrightness: { value: 0 },
      uStarsTwinkleSpeed: { value: 0 },
      uStarsTwinkleAmount: { value: 0 },
      uStarsColor: { value: new THREE.Color() },
      uStarsOpacity: { value: 0 },
    };
    this.reset();
  }

  public update(hour: number, timing: SunTiming): void {
    this.uniforms.uStarsOpacity.value = nightFade(hour, timing, SKY.stars.fade);
  }

  public reset(): void {
    const { stars } = SKY;
    const uniforms = this.uniforms;
    uniforms.uStarsDensity.value = stars.density;
    uniforms.uStarsBrightness.value = stars.brightness;
    uniforms.uStarsTwinkleSpeed.value = stars.twinkleSpeed;
    uniforms.uStarsTwinkleAmount.value = stars.twinkleAmount;
    uniforms.uStarsColor.value.setHex(stars.color);
  }
}
