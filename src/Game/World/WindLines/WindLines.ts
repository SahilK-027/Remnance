import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import { WIND_LINES } from '../../../Config/windLines';
import type { DayPreset } from '../../../Types/dayNight';
import type { StrandShape, WindLinesParams } from '../../../Types/windLines';
import type HeightField from '../Terrain/HeightField';
import type Wind from '../Wind/Wind';
import AirTint from './AirTint';
import WindLine from './WindLine';

export default class WindLines {
  private static readonly REFERENCE_SPEED = 3.5; // wind speed the base interval and duration are set for
  private static readonly SMOOTH_PASSES = 3; // ground smoothing along a path

  private readonly wind: Wind;
  private readonly heightField: HeightField;
  private readonly pool: WindLine[];
  private readonly free: WindLine[]; // scratch, idle lines this gust
  private readonly path: Float32Array;
  private readonly ground: Float32Array;
  private readonly shape: StrandShape;
  private readonly airTint: AirTint;
  private readonly random: () => number;
  private readonly focus: THREE.Vector3;
  private time: number;
  private untilNext: number; // s to the next gust
  private rain: number;
  private snow: number;

  public readonly params: WindLinesParams;
  public readonly group: THREE.Group;
  public duration: number; // s, current ribbon life

  public constructor(wind: Wind, heightField: HeightField) {
    this.wind = wind;
    this.heightField = heightField;
    this.params = WindLines.defaultParams();
    this.group = new THREE.Group();
    this.pool = [];
    this.free = [];
    this.path = new Float32Array(WindLine.POINTS * 3);
    this.ground = new Float32Array(WindLine.POINTS);
    this.shape = {
      meanderAmplitude: 0,
      meanderFrequency: 0,
      meanderPhase: 0,
      height: 0,
      lateral: 0,
      strand: 0,
    };
    this.airTint = new AirTint();
    this.random = Math.random;
    this.focus = new THREE.Vector3();
    this.time = 0;
    this.untilNext = 0;
    this.rain = 0;
    this.snow = 0;
    this.duration = this.params.duration;
    this.resize(WIND_LINES.poolSize);
  }

  public get inFlight(): number {
    return this.pool.reduce(
      (count, line) => count + (line.available ? 0 : 1),
      0,
    );
  }

  public get wetness(): number {
    return THREE.MathUtils.clamp(Math.max(this.rain, this.snow * 0.6), 0, 1);
  }

  public setWeather(rain: number, snow: number): void {
    this.rain = THREE.MathUtils.clamp(rain, 0, 1);
    this.snow = THREE.MathUtils.clamp(snow, 0, 1);
  }

  public resetParams(): void {
    Object.assign(this.params, WindLines.defaultParams());
  }

  public update(focus: THREE.Vector3, preset: DayPreset, delta: number): void {
    if (delta <= 0) return;
    this.time += delta;
    this.focus.copy(focus);
    this.untilNext -= delta;
    if (this.untilNext <= 0) {
      this.spawn();
      this.untilNext = this.nextInterval();
    }
    this.advance(preset, delta);
  }

  public spawn(): void {
    const focus = this.focus;
    const config = WIND_LINES;
    const { smoothstep, lerp } = THREE.MathUtils;
    const speed = this.wind.speed;
    this.duration =
      this.params.duration /
      THREE.MathUtils.clamp(
        Math.sqrt(speed / WindLines.REFERENCE_SPEED),
        0.6,
        1.4,
      );
    if (this.random() >= smoothstep(speed, config.minSpeed, config.fullSpeed)) {
      return;
    }

    const storm = this.wind.sustainedSpeed >= config.stormSpeed;
    this.resize(storm ? config.poolSizeStorm : config.poolSize);
    const rough = this.roughness();
    this.free.length = 0;
    for (const line of this.pool) if (line.available) this.free.push(line);
    const strandShare = smoothstep(
      speed,
      config.strandSpeed.min,
      config.strandSpeed.max,
    );
    const wanted =
      (storm
        ? config.strandsStorm
        : Math.floor(
            lerp(
              config.strands.min,
              config.strands.max + 0.999,
              strandShare * (0.6 + this.random() * 0.4),
            ),
          )) + Math.round(rough * config.rough.extraStrands);
    const count = Math.min(wanted, this.free.length);
    if (count === 0) return;

    const direction = this.wind.direction;
    const directionLength = Math.hypot(direction.x, direction.y) || 1;
    const directionX = direction.x / directionLength;
    const directionZ = direction.y / directionLength;
    const { lengthMax, heightMax, spawnRadius, thickness } = this.params;
    const length =
      (config.length.min + this.random() * (lengthMax - config.length.min)) *
      (1 + rough * (config.rough.length - 1));
    const sideOffset = (this.random() * 2 - 1) * spawnRadius;
    const back = length * (0.35 + this.random() * 0.25);
    const startX = focus.x - directionX * back - directionZ * sideOffset;
    const startZ = focus.z - directionZ * back + directionX * sideOffset;
    const heightMin = lerp(config.height.min, config.rough.height.min, rough);
    const heightTop = lerp(heightMax, config.rough.height.max, rough);
    const shape = this.shape;
    shape.meanderAmplitude =
      ((storm ? 0.4 : 0.8) + this.random() * (storm ? 0.4 : 0.9)) *
      (1 - 0.5 * rough);
    shape.meanderFrequency = (Math.PI * 2) / (12 + this.random() * 10);
    shape.meanderPhase = this.random() * Math.PI * 2;
    shape.height = heightMin + this.random() * (heightTop - heightMin);
    const lift = 1 + rough * (config.rough.lift - 1);
    const wide = 1 + rough * (config.rough.width - 1);
    const width = thickness + this.wind.gust * config.thicknessGust;

    for (let strand = 0; strand < count; strand++) {
      const line = this.free[strand];
      if (!line) break;
      shape.strand = strand;
      shape.lateral = (strand - (count - 1) / 2) * (0.6 + this.random() * 0.5);
      this.buildPath(startX, startZ, directionX, directionZ, length);
      line.setPath(this.path, this.random);
      line.mesh.visible = true;
      line.available = false;
      line.set('uThickness', width * wide * (0.75 + this.random() * 0.5));
      line.set('uOpacity', config.opacity * lift);
      line.set('uProgress', 0);
      line.elapsed = -strand * (0.18 + this.random() * 0.2);
      line.duration =
        (this.duration * (0.92 + this.random() * 0.16)) / (1 + rough * 0.3);
    }
  }

  public destroy(): void {
    for (const line of this.pool) line.destroy();
    this.pool.length = 0;
    this.group.removeFromParent();
  }

  private advance(preset: DayPreset, delta: number): void {
    const config = WIND_LINES;
    let tinted = false;
    let envMix: number = config.envMix;
    let airScale = 1;
    for (const line of this.pool) {
      if (line.available) continue;
      if (!tinted) {
        this.airTint.update(preset, this.wetness);
        const night = 1 - this.airTint.day;
        envMix = THREE.MathUtils.lerp(config.envMix, config.envMixNight, night);
        airScale = Math.max(this.airTint.opacity, config.nightOpacity * night);
        tinted = true;
      }
      (line.uniforms.uColor?.value as THREE.Color).copy(this.airTint.color);
      line.set('uAirScale', airScale);
      line.set('uEnvMix', envMix);
      line.set('uTime', this.time);
      line.elapsed += delta;
      const progress =
        line.duration > 0
          ? THREE.MathUtils.clamp(line.elapsed / line.duration, 0, 1)
          : 1;
      line.set('uProgress', progress);
      if (progress >= 1) {
        line.mesh.visible = false;
        line.available = true;
      }
    }
  }

  private buildPath(
    startX: number,
    startZ: number,
    directionX: number,
    directionZ: number,
    length: number,
  ): void {
    const shape = this.shape;
    const count = WindLine.POINTS;
    const path = this.path;
    const ground = this.ground;
    const perpendicularX = -directionZ;
    const perpendicularZ = directionX;
    for (let i = 0; i < count; i++) {
      const distance = (i / (count - 1)) * length;
      const lateral =
        shape.lateral +
        shape.meanderAmplitude *
          Math.sin(distance * shape.meanderFrequency + shape.meanderPhase) +
        shape.meanderAmplitude *
          0.4 *
          Math.sin(
            distance * shape.meanderFrequency * 2.3 + shape.meanderPhase * 1.7,
          ) +
        0.45 * Math.sin(distance * 0.35 + shape.strand * 2.1);
      const x = startX + directionX * distance + perpendicularX * lateral;
      const z = startZ + directionZ * distance + perpendicularZ * lateral;
      path[i * 3] = x;
      path[i * 3 + 2] = z;
      ground[i] = Math.max(this.heightField.getHeight(x, z), WATER.level);
    }
    for (let pass = 0; pass < WindLines.SMOOTH_PASSES; pass++) {
      let previous = ground[0] ?? 0;
      for (let i = 1; i < count - 1; i++) {
        const current = ground[i] ?? 0;
        ground[i] = Math.max(
          current,
          (previous + current + (ground[i + 1] ?? 0)) / 3,
        );
        previous = current;
      }
    }
    for (let i = 0; i < count; i++) {
      const distance = (i / (count - 1)) * length;
      path[i * 3 + 1] =
        (ground[i] ?? 0) +
        shape.height +
        0.35 * Math.sin(distance * 0.22 + shape.meanderPhase + shape.strand) +
        shape.strand * 0.18;
    }
  }

  private nextInterval(): number {
    const { intervalMin, intervalMax } = this.params;
    const speedShare = THREE.MathUtils.clamp(
      Math.sqrt(this.wind.speed / WindLines.REFERENCE_SPEED),
      0.4,
      1.5,
    );
    const busy = 1 + this.roughness() * (WIND_LINES.rough.frequency - 1);
    const milliseconds =
      intervalMin + this.random() * (intervalMax - intervalMin);
    return milliseconds / speedShare / busy / 1000;
  }

  private roughness(): number {
    const winter =
      this.wind.season === 'winter' ? WIND_LINES.winterRoughness : 0;
    return THREE.MathUtils.clamp(Math.max(this.rain, this.snow, winter), 0, 1);
  }

  private resize(size: number): void {
    while (this.pool.length < size) {
      const line = new WindLine();
      this.pool.push(line);
      this.group.add(line.mesh);
    }
    for (let i = this.pool.length - 1; i >= 0 && this.pool.length > size; i--) {
      const line = this.pool[i];
      if (!line?.available) continue;
      line.destroy();
      this.pool.splice(i, 1);
    }
  }

  private static defaultParams(): WindLinesParams {
    const config = WIND_LINES;
    return {
      intervalMin: config.interval.min,
      intervalMax: config.interval.max,
      duration: config.duration,
      thickness: config.thickness,
      lengthMax: config.length.max,
      heightMax: config.height.max,
      spawnRadius: config.spawnRadius,
    };
  }
}
