import * as THREE from 'three';
import { AIR_TINT } from '../../../Config/windLines';
import type { DayPreset } from '../../../Types/dayNight';

export default class AirTint {
  private readonly grey: THREE.Color;

  public readonly color: THREE.Color; // linear
  public opacity: number; // night and weather damping, 0 to 1
  public day: number; // 0 night, 1 day

  public constructor() {
    this.grey = new THREE.Color();
    this.color = new THREE.Color(0.6, 0.65, 0.7);
    this.opacity = 1;
    this.day = 1;
  }

  public update(preset: DayPreset, wet: number): void {
    const config = AIR_TINT;
    const { clamp, smoothstep, lerp } = THREE.MathUtils;
    const keyShare = clamp(
      preset.keyLightIntensity / config.keyIntensityRef,
      0,
      1,
    );
    this.day = smoothstep(
      AirTint.luminance(preset.fogColor),
      config.nightLumLow,
      config.nightLumHigh,
    );
    const brightness = lerp(
      config.nightBrightness,
      config.dayBrightness,
      this.day * keyShare,
    );
    const color = this.color
      .setRGB(1, 1, 1)
      .lerp(preset.keyLightColor, config.keyHue);
    color.multiplyScalar(
      brightness / Math.max(color.r, color.g, color.b, 1e-4),
    );

    if (wet > 0) {
      const level = AirTint.luminance(color);
      color.lerp(
        this.grey.setRGB(level, level, level),
        config.weatherDesat * wet,
      );
      color.multiplyScalar(1 - config.weatherDim * wet);
    }
    const peak = Math.max(color.r, color.g, color.b);
    if (peak > config.maxBrightness) {
      color.multiplyScalar(config.maxBrightness / peak);
    }
    this.opacity =
      lerp(config.nightOpacity, 1, this.day) *
      (1 - config.weatherOpacityDrop * wet);
  }

  private static luminance(color: THREE.Color): number {
    return color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722;
  }
}
