import * as THREE from 'three';
import { LOADER_BLEND, LOADER_SEASONS } from '../../Config/loader';
import type { LoaderSeasonLook } from '../../Types/loader';
import type { Season } from '../../Types/seasons';

export default class LoaderSeason {
  private goal: LoaderSeasonLook;
  private seasonValue: Season;

  public readonly uniforms: {
    readonly uSeasonHue: THREE.IUniform<number>;
    readonly uSeasonMix: THREE.IUniform<number>;
    readonly uSeasonSaturation: THREE.IUniform<number>;
    readonly uSeasonLift: THREE.IUniform<number>;
    readonly uSeasonWarm: THREE.IUniform<THREE.Vector3>;
  };
  public readonly rain: THREE.IUniform<number>;
  public readonly snow: THREE.IUniform<number>;

  public constructor(season: Season) {
    this.seasonValue = season;
    this.goal = LOADER_SEASONS[season];
    const { hue, mix, saturation, lift, warm, rain, snow } = this.goal;
    this.uniforms = {
      uSeasonHue: { value: hue },
      uSeasonMix: { value: mix },
      uSeasonSaturation: { value: saturation },
      uSeasonLift: { value: lift },
      uSeasonWarm: { value: new THREE.Vector3(...warm) },
    };
    this.rain = { value: rain };
    this.snow = { value: snow };
  }

  public get season(): Season {
    return this.seasonValue;
  }

  public set season(season: Season) {
    this.seasonValue = season;
    this.goal = LOADER_SEASONS[season];
  }

  public update(): void {
    const { look, weather } = LOADER_BLEND;
    const { goal, uniforms } = this;
    uniforms.uSeasonHue.value += (goal.hue - uniforms.uSeasonHue.value) * look;
    uniforms.uSeasonMix.value += (goal.mix - uniforms.uSeasonMix.value) * look;
    uniforms.uSeasonSaturation.value +=
      (goal.saturation - uniforms.uSeasonSaturation.value) * look;
    uniforms.uSeasonLift.value +=
      (goal.lift - uniforms.uSeasonLift.value) * look;
    const warm = uniforms.uSeasonWarm.value;
    warm.x += (goal.warm[0] - warm.x) * look;
    warm.y += (goal.warm[1] - warm.y) * look;
    warm.z += (goal.warm[2] - warm.z) * look;
    this.rain.value += (goal.rain - this.rain.value) * weather;
    this.snow.value += (goal.snow - this.snow.value) * weather;
  }
}
