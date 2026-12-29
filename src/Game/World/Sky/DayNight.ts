import * as THREE from 'three';
import { BLOOD_MOON } from '../../../Config/bloodMoon';
import { DAY_NIGHT } from '../../../Config/dayNight';
import type {
  DayPhase,
  DayPreset,
  DayPresetConfig,
  SunTiming,
} from '../../../Types/dayNight';

type ColorKey =
  | 'skyColor'
  | 'horizonColor'
  | 'fogColor'
  | 'cloudsColor'
  | 'keyLightColor'
  | 'fillLightColor'
  | 'backLightColor'
  | 'mistColor';

type ScalarKey = Exclude<keyof DayPreset, ColorKey>;

export default class DayNight {
  private static readonly HOURS_PER_DAY = 24;
  private static readonly COLOR_KEYS: readonly ColorKey[] = [
    'skyColor',
    'horizonColor',
    'fogColor',
    'cloudsColor',
    'keyLightColor',
    'fillLightColor',
    'backLightColor',
    'mistColor',
  ];
  private static readonly SCALAR_KEYS: readonly ScalarKey[] = [
    'keyLightIntensity',
    'fillLightIntensity',
    'backLightIntensity',
    'environmentIntensity',
    'fogScatterDensity',
    'fogExtinctionDensity',
    'fogScatterFalloff',
    'fogExtinctionFalloff',
    'fogStartDistance',
    'fogInscatterStrength',
    'fogCeiling',
    'fogCeilingFade',
  ];

  private stablePhase: DayPhase | 'bloodMoon' | null; // full day or night already copied, skipped until a preset changes
  private bloodMoonFading: boolean; // blood moon ended, its sky holds until the dawn to day blend

  public readonly presets: Record<DayPhase, DayPreset>;
  public readonly bloodMoonPreset: DayPreset;
  public readonly current: DayPreset;
  public readonly timing: SunTiming;
  public hour: number;
  public dayCount: number;
  public realMinutesPerCycle: number;
  public bloodMoon: boolean;

  public constructor() {
    this.presets = DayNight.createPresets();
    this.bloodMoonPreset = DayNight.createPreset(BLOOD_MOON.atmosphere);
    this.bloodMoon = false;
    this.bloodMoonFading = false;
    this.current = DayNight.createPreset(DAY_NIGHT.presets.day);
    this.timing = {
      sunrise: DAY_NIGHT.dawnStart + DAY_NIGHT.sunriseOffset,
      sunset: DAY_NIGHT.duskEnd + DAY_NIGHT.sunsetOffset,
      dawnStart: DAY_NIGHT.dawnStart,
      duskEnd: DAY_NIGHT.duskEnd,
    };
    this.hour = DAY_NIGHT.startHour;
    this.dayCount = 0;
    this.realMinutesPerCycle = DAY_NIGHT.realMinutesPerCycle;
    this.stablePhase = null;
    this.updateColors();
  }

  public get phase(): DayPhase {
    const { dawnStart, dawnEnd, dayStart, duskStart, duskEnd } = DAY_NIGHT;
    const hour = this.hour;
    if (hour >= dawnStart && hour < dawnEnd) return 'dawn';
    if (hour >= dayStart && hour < duskStart) return 'day';
    if (hour >= duskStart && hour < duskEnd) return 'dusk';
    return 'night';
  }

  public get gameHours(): number {
    return this.dayCount * DayNight.HOURS_PER_DAY + this.hour;
  }

  public enableBloodMoon(): void {
    this.bloodMoon = true;
    this.bloodMoonFading = false;
    this.invalidate();
  }

  public disableBloodMoon(): void {
    this.bloodMoonFading = true;
  }

  public invalidate(): void {
    this.stablePhase = null;
    this.updateColors();
  }

  public applySeason(
    presets: Readonly<Record<DayPhase, DayPresetConfig>>,
  ): void {
    for (const phase of Object.keys(this.presets) as DayPhase[]) {
      DayNight.write(this.presets[phase], presets[phase]);
    }
    this.invalidate();
  }

  public resetPresets(): void {
    const defaults = DayNight.createPresets();
    for (const phase of Object.keys(defaults) as DayPhase[]) {
      DayNight.copy(this.presets[phase], defaults[phase]);
    }
    DayNight.copy(
      this.bloodMoonPreset,
      DayNight.createPreset(BLOOD_MOON.atmosphere),
    );
    this.realMinutesPerCycle = DAY_NIGHT.realMinutesPerCycle;
    this.invalidate();
  }

  public update(delta: number): void {
    const secondsPerHour =
      (this.realMinutesPerCycle * 60) / DayNight.HOURS_PER_DAY;
    this.hour += delta / secondsPerHour;
    while (this.hour >= DayNight.HOURS_PER_DAY) {
      this.hour -= DayNight.HOURS_PER_DAY;
      this.dayCount++;
    }
    this.updateColors();
  }

  private updateColors(): void {
    const { dawnStart, dawnEnd, duskStart, duskEnd, blendHours } = DAY_NIGHT;
    const { dawn, day, dusk } = this.presets;
    const night = this.bloodMoon ? this.bloodMoonPreset : this.presets.night;
    const hour = this.hour;
    const dayBlendEnd = DAY_NIGHT.dayStart + blendHours;
    const nightBlendEnd = duskEnd + blendHours;

    if (hour >= dawnStart && hour < dawnEnd) {
      this.blend(night, dawn, (hour - dawnStart) / (dawnEnd - dawnStart));
    } else if (hour >= dawnEnd && hour < dayBlendEnd) {
      this.blend(dawn, day, (hour - dawnEnd) / (dayBlendEnd - dawnEnd));
      if (this.bloodMoonFading) {
        this.bloodMoonFading = false;
        this.bloodMoon = false;
      }
    } else if (hour >= dayBlendEnd && hour < duskStart) {
      this.hold('day', day);
    } else if (hour >= duskStart && hour < duskEnd) {
      this.blend(day, dusk, (hour - duskStart) / (duskEnd - duskStart));
    } else if (hour >= duskEnd && hour < nightBlendEnd) {
      this.blend(dusk, night, (hour - duskEnd) / blendHours);
    } else {
      this.hold(this.bloodMoon ? 'bloodMoon' : 'night', night);
    }
  }

  private blend(from: DayPreset, to: DayPreset, amount: number): void {
    this.stablePhase = null;
    const current = this.current;
    for (const key of DayNight.COLOR_KEYS) {
      current[key].lerpColors(from[key], to[key], amount);
    }
    for (const key of DayNight.SCALAR_KEYS) {
      current[key] = THREE.MathUtils.lerp(from[key], to[key], amount);
    }
  }

  private hold(phase: DayPhase | 'bloodMoon', preset: DayPreset): void {
    if (this.stablePhase === phase) return;
    this.stablePhase = phase;
    DayNight.copy(this.current, preset);
  }

  private static copy(target: DayPreset, source: DayPreset): void {
    for (const key of DayNight.COLOR_KEYS) target[key].copy(source[key]);
    for (const key of DayNight.SCALAR_KEYS) target[key] = source[key];
  }

  private static write(target: DayPreset, source: DayPresetConfig): void {
    for (const key of DayNight.COLOR_KEYS) target[key].setHex(source[key]);
    for (const key of DayNight.SCALAR_KEYS) target[key] = source[key];
  }

  private static createPresets(): Record<DayPhase, DayPreset> {
    const { night, dawn, day, dusk } = DAY_NIGHT.presets;
    return {
      night: DayNight.createPreset(night),
      dawn: DayNight.createPreset(dawn),
      day: DayNight.createPreset(day),
      dusk: DayNight.createPreset(dusk),
    };
  }

  private static createPreset(config: DayPresetConfig): DayPreset {
    return {
      skyColor: new THREE.Color(config.skyColor),
      horizonColor: new THREE.Color(config.horizonColor),
      fogColor: new THREE.Color(config.fogColor),
      cloudsColor: new THREE.Color(config.cloudsColor),
      keyLightColor: new THREE.Color(config.keyLightColor),
      fillLightColor: new THREE.Color(config.fillLightColor),
      backLightColor: new THREE.Color(config.backLightColor),
      keyLightIntensity: config.keyLightIntensity,
      fillLightIntensity: config.fillLightIntensity,
      backLightIntensity: config.backLightIntensity,
      environmentIntensity: config.environmentIntensity,
      fogScatterDensity: config.fogScatterDensity,
      fogExtinctionDensity: config.fogExtinctionDensity,
      fogScatterFalloff: config.fogScatterFalloff,
      fogExtinctionFalloff: config.fogExtinctionFalloff,
      fogStartDistance: config.fogStartDistance,
      fogInscatterStrength: config.fogInscatterStrength,
      fogCeiling: config.fogCeiling,
      fogCeilingFade: config.fogCeilingFade,
      mistColor: new THREE.Color(config.mistColor),
    };
  }
}
