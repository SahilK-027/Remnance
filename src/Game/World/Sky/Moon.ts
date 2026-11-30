import * as THREE from 'three';
import { DAY_NIGHT } from '../../../Config/dayNight';
import { SKY } from '../../../Config/sky';
import type { SunTiming } from '../../../Types/dayNight';
import type { MoonPhaseConfig } from '../../../Types/sky';
import { nightFade } from './nightFade';

export interface MoonUniforms {
  readonly uMoonDirection: THREE.IUniform<THREE.Vector3>;
  readonly uMoonRadius: THREE.IUniform<number>;
  readonly uMoonGlowSize: THREE.IUniform<number>;
  readonly uMoonGlowIntensity: THREE.IUniform<number>;
  readonly uMoonGlowColor: THREE.IUniform<THREE.Color>;
  readonly uMoonOpacity: THREE.IUniform<number>;
  readonly uMoonPhase: THREE.IUniform<number>;
}

export default class Moon {
  private static readonly UP = new THREE.Vector3(0, 1, 0);
  private static readonly NEW_MOON = 0.5;

  private readonly risen: THREE.Vector3; // direction before the sky rotation

  public readonly uniforms: MoonUniforms;
  public readonly direction: THREE.Vector3; // where the moon hangs while up, rotated with the sky
  public phaseName: string;

  public constructor() {
    this.risen = new THREE.Vector3(0, SKY.moon.elevation, 0.866).normalize();
    this.direction = this.risen.clone();
    this.phaseName = '';
    this.uniforms = {
      uMoonDirection: { value: new THREE.Vector3(0, -1, 0) },
      uMoonRadius: { value: SKY.moon.radius },
      uMoonGlowSize: { value: 0 },
      uMoonGlowIntensity: { value: 0 },
      uMoonGlowColor: { value: new THREE.Color() },
      uMoonOpacity: { value: 0 },
      uMoonPhase: { value: 0 },
    };
  }

  public get opacity(): number {
    return this.uniforms.uMoonOpacity.value;
  }

  public update(
    hour: number,
    timing: SunTiming,
    dayCount: number,
    skyRotation: number,
  ): void {
    const phase = Moon.phaseOf(dayCount, hour);
    this.phaseName = phase.name;
    const uniforms = this.uniforms;
    uniforms.uMoonPhase.value = phase.phase;
    uniforms.uMoonGlowColor.value.setHex(phase.glowColor);
    uniforms.uMoonGlowSize.value = phase.glowSize;
    uniforms.uMoonGlowIntensity.value = phase.glowIntensity;

    const opacity =
      phase.phase === Moon.NEW_MOON
        ? 0
        : nightFade(hour, timing, SKY.moon.fade);
    uniforms.uMoonOpacity.value = opacity;

    this.direction
      .copy(this.risen)
      .applyAxisAngle(Moon.UP, skyRotation * SKY.moon.rotationShare);
    if (opacity > 0) uniforms.uMoonDirection.value.copy(this.direction);
    else uniforms.uMoonDirection.value.set(0, -1, 0);
  }

  private static phaseOf(dayCount: number, hour: number): MoonPhaseConfig {
    const phases = SKY.moon.phases;
    const night = hour < DAY_NIGHT.dawnEnd ? dayCount - 1 : dayCount;
    const index = ((night % phases.length) + phases.length) % phases.length;
    return phases[index] ?? phases[0];
  }
}
