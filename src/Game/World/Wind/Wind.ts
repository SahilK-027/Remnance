import * as THREE from 'three';
import { WIND } from '../../../Config/wind';
import type {
  WindParams,
  WindSeason,
  WindSeasonProfile,
  WindState,
} from '../../../Types/wind';
import { shortestAngle } from '../../Utils/angle';
import { signedNoise, valueNoise } from '../../Utils/noise';

export default class Wind implements WindState {
  private static readonly SEED_DAY = 3.7;
  private static readonly SEED_WANDER = 9.1;
  private static readonly SEED_GUST = 1.3;
  private static readonly SEED_GUST_FINE = 5.9;
  private static readonly SEED_SWING = 2.2;
  private static readonly SEED_TURBULENCE = 4.4;

  private readonly profile: {
    speed: number;
    gust: number;
    gustRate: number;
    swing: number;
    calmBias: number;
    prevailing: number; // rad
    veer: number; // rad
    wander: number; // rad
  };
  private clock: number; // real s, drives gusts and turbulence
  private gustPhase: number;
  private profileReady: boolean;
  private speedReady: boolean;
  private rainTarget: number;
  private snowTarget: number;
  private rain: number;
  private snow: number;
  private angleRadians: number;
  private prevailingRadians: number;

  public readonly params: WindParams;
  public readonly direction: THREE.Vector2;
  public readonly prevailingDirection: THREE.Vector2;
  public readonly scroll: THREE.Vector2;
  public season: WindSeason;
  public speed: number;
  public sustainedSpeed: number;
  public gust: number;
  public phase: number;
  public angle: number; // deg, debug readout

  public constructor() {
    this.params = Wind.defaultParams();
    this.season = 'spring';
    this.profile = {
      speed: 1,
      gust: 1,
      gustRate: 1,
      swing: 1,
      calmBias: 1,
      prevailing: THREE.MathUtils.degToRad(WIND.baseAngle),
      veer: 0,
      wander: 0,
    };
    this.clock = 0;
    this.gustPhase = 0;
    this.profileReady = false;
    this.speedReady = false;
    this.rainTarget = 0;
    this.snowTarget = 0;
    this.rain = 0;
    this.snow = 0;
    this.angleRadians = THREE.MathUtils.degToRad(WIND.baseAngle);
    this.prevailingRadians = this.angleRadians;
    this.direction = new THREE.Vector2(
      Math.cos(this.angleRadians),
      Math.sin(this.angleRadians),
    );
    this.prevailingDirection = this.direction.clone();
    this.scroll = new THREE.Vector2();
    this.speed = WIND.baseSpeed;
    this.sustainedSpeed = WIND.baseSpeed;
    this.gust = 0;
    this.phase = 0;
    this.angle = WIND.baseAngle;
  }

  public setRain(intensity: number): void {
    this.rainTarget = THREE.MathUtils.clamp(intensity, 0, 1);
  }

  public setSnow(intensity: number): void {
    this.snowTarget = THREE.MathUtils.clamp(intensity, 0, 1);
  }

  public resetParams(): void {
    Object.assign(this.params, Wind.defaultParams());
  }

  public update(rawDelta: number, hour: number, dayCount: number): void {
    const delta = Math.min(rawDelta, WIND.maxDelta);
    this.clock += delta;
    this.updateWeather(delta);
    this.updateProfile(delta);

    const { params, profile } = this;
    const { rain, snow } = WIND;
    const weatherSpeed = 1 + this.rain * rain.speed + this.snow * snow.speed;
    const weatherGust = this.rain * rain.gust + this.snow * snow.gust;
    let sustained: number;
    let gustiness: number;
    let angle: number;
    if (params.dynamic) {
      const totalHours = dayCount * 24 + hour;
      const diurnalSpeed =
        Math.max(Wind.diurnal(hour, 1), 0) ** profile.calmBias;
      const dayScale =
        1 +
        WIND.dayVariation *
          (valueNoise(totalHours / 24, Wind.SEED_DAY) * 2 - 1);
      sustained =
        params.baseSpeed *
        params.multiplier *
        profile.speed *
        diurnalSpeed *
        dayScale *
        weatherSpeed;
      gustiness =
        params.gustStrength * profile.gust * Wind.diurnal(hour, 2) +
        weatherGust;
      const veer =
        profile.veer *
        Math.cos(((hour - WIND.veerPeakHour) / 24) * Math.PI * 2);
      const wander =
        profile.wander *
        signedNoise(totalHours / WIND.wanderPeriodHours, Wind.SEED_WANDER);
      angle = profile.prevailing + veer + wander;
    } else {
      sustained = params.baseSpeed * params.multiplier * weatherSpeed;
      gustiness = params.gustStrength + weatherGust;
      angle = THREE.MathUtils.degToRad(params.baseAngle);
    }
    gustiness = Math.min(1, gustiness);
    this.settle(delta, sustained, gustiness, angle);
  }

  private settle(
    delta: number,
    sustained: number,
    gustiness: number,
    angle: number,
  ): void {
    const { params, profile } = this;
    this.gustPhase += delta * params.gustFrequency * profile.gustRate;
    const envelope =
      valueNoise(this.gustPhase, Wind.SEED_GUST) * 0.7 +
      valueNoise(this.gustPhase * 2.7, Wind.SEED_GUST_FINE) * 0.3;
    const gust =
      THREE.MathUtils.smoothstep(envelope, WIND.gustThreshold, 1) * gustiness;
    const lull =
      (1 - THREE.MathUtils.smoothstep(envelope, 0, WIND.gustThreshold)) *
      WIND.lullDepth *
      gustiness;
    const swing =
      THREE.MathUtils.degToRad(WIND.gustSwing) *
      profile.swing *
      gust *
      signedNoise(this.gustPhase * 0.7, Wind.SEED_SWING);
    const turbulence = Math.min(
      1,
      params.turbulence +
        this.rain * WIND.rain.turbulence +
        this.snow * WIND.snow.turbulence,
    );
    const jitter =
      turbulence *
      THREE.MathUtils.degToRad(WIND.turbulenceMax) *
      signedNoise(this.clock * WIND.turbulenceRate, Wind.SEED_TURBULENCE);
    const targetSpeed = THREE.MathUtils.clamp(
      sustained * (1 + gust * WIND.gustSpeedBoost) * (1 - lull),
      0,
      10,
    );

    const share = this.speedReady
      ? 1 - Math.exp(-delta / WIND.responseSeconds)
      : 1;
    this.speedReady = true;
    this.speed += (targetSpeed - this.speed) * share;
    this.sustainedSpeed +=
      (Math.min(sustained, 10) - this.sustainedSpeed) * share;
    this.gust += (gust - this.gust) * share;
    this.angleRadians +=
      shortestAngle(this.angleRadians, angle + swing + jitter) * share;
    this.prevailingRadians +=
      shortestAngle(this.prevailingRadians, angle) * share;

    this.direction.set(
      Math.cos(this.angleRadians),
      Math.sin(this.angleRadians),
    );
    this.prevailingDirection.set(
      Math.cos(this.prevailingRadians),
      Math.sin(this.prevailingRadians),
    );
    this.angle = THREE.MathUtils.euclideanModulo(
      THREE.MathUtils.radToDeg(this.angleRadians),
      360,
    );
    this.phase += this.speed * delta;
    this.scroll.x += this.direction.x * this.speed * delta;
    this.scroll.y += this.direction.y * this.speed * delta;
  }

  private updateWeather(delta: number): void {
    const share = 1 - Math.exp(-delta / WIND.weatherBlendSeconds);
    this.rain += (this.rainTarget - this.rain) * share;
    this.snow += (this.snowTarget - this.snow) * share;
  }

  private updateProfile(delta: number): void {
    const target: WindSeasonProfile = WIND.seasons[this.season];
    const profile = this.profile;
    const share = this.profileReady
      ? 1 - Math.exp(-delta / WIND.seasonBlendSeconds)
      : 1;
    this.profileReady = true;
    const { degToRad } = THREE.MathUtils;
    profile.speed += (target.speed - profile.speed) * share;
    profile.gust += (target.gust - profile.gust) * share;
    profile.gustRate += (target.gustRate - profile.gustRate) * share;
    profile.swing += (target.swing - profile.swing) * share;
    profile.calmBias += (target.calmBias - profile.calmBias) * share;
    profile.veer += (degToRad(target.veer) - profile.veer) * share;
    profile.wander += (degToRad(target.wander) - profile.wander) * share;
    profile.prevailing +=
      shortestAngle(profile.prevailing, degToRad(target.prevailing)) * share;
  }

  private static diurnal(hour: number, column: 1 | 2): number {
    const keys = WIND.diurnal;
    let index = keys.length - 1;
    for (let i = 0; i < keys.length; i++) {
      if ((keys[i]?.[0] ?? 0) > hour) break;
      index = i;
    }
    const from = keys[index] ?? keys[0];
    const to = keys[(index + 1) % keys.length] ?? keys[0];
    let toHour = to[0];
    let at = hour;
    if (toHour <= from[0]) toHour += 24;
    if (at < from[0]) at += 24;
    const eased =
      0.5 - 0.5 * Math.cos(((at - from[0]) / (toHour - from[0])) * Math.PI);
    return from[column] + (to[column] - from[column]) * eased;
  }

  private static defaultParams(): WindParams {
    return {
      dynamic: true,
      baseSpeed: WIND.baseSpeed,
      baseAngle: WIND.baseAngle,
      gustStrength: WIND.gustStrength,
      gustFrequency: WIND.gustFrequency,
      turbulence: WIND.turbulence,
      multiplier: 1,
    };
  }
}
