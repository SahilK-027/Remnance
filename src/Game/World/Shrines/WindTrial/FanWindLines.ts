import * as THREE from 'three';
import { WIND_TRIAL } from '../../../../Config/windTrial';
import WindLine from '../../../World/WindLines/WindLine';

export default class FanWindLines {
  private readonly pool: WindLine[];
  private readonly path: Float32Array;
  private readonly color: THREE.Color;
  private wait: number; // s until the next ribbon leaves the fan
  private elapsed: number;

  public constructor(parent: THREE.Object3D) {
    const { count, color } = WIND_TRIAL.windLines;
    this.color = new THREE.Color(color);
    this.path = new Float32Array(WindLine.POINTS * 3);
    this.pool = Array.from({ length: count }, () => {
      const line = new WindLine();
      line.mesh.visible = false;
      line.mesh.frustumCulled = false;
      (line.uniforms.uColor?.value as THREE.Color).copy(this.color);
      parent.add(line.mesh);
      return line;
    });
    this.wait = 0;
    this.elapsed = 0;
  }

  public update(
    delta: number,
    wind: number,
    fanX: number,
    fanY: number,
    fanZ: number,
  ): void {
    const config = WIND_TRIAL.windLines;
    this.elapsed += delta;
    const strength = Math.min(1, Math.abs(wind) / config.fullWind);
    this.wait -= delta;
    if (strength > 0.05 && this.wait <= 0) {
      this.wait =
        config.interval[1] -
        (config.interval[1] - config.interval[0]) * strength;
      const [few, many] = config.strands;
      const strands = Math.round(few + (many - few) * strength);
      for (let i = 0; i < strands; i++)
        this.spawn(Math.sign(wind), fanX, fanY, fanZ, strength);
    }
    for (const line of this.pool) {
      if (line.available) continue;
      line.elapsed += delta;
      const progress = THREE.MathUtils.clamp(
        line.elapsed / line.duration,
        0,
        1,
      );
      line.set('uProgress', progress);
      line.set('uTime', this.elapsed);
      line.set('uAirScale', 0.5 + 0.5 * strength);
      if (progress >= 1) {
        line.mesh.visible = false;
        line.available = true;
      }
    }
  }

  public destroy(): void {
    for (const line of this.pool) line.destroy();
  }

  private spawn(
    direction: number,
    fanX: number,
    fanY: number,
    fanZ: number,
    strength: number,
  ): void {
    const line = this.pool.find((candidate) => candidate.available);
    if (!line) return;
    const config = WIND_TRIAL.windLines;
    const angle = Math.random() * Math.PI * 2;
    const reach = Math.sqrt(Math.random()) * config.mouth;
    const startY = fanY + Math.sin(angle) * reach;
    const startZ = fanZ + Math.cos(angle) * reach;
    const phase = Math.random() * Math.PI * 2;
    const frequency = (Math.PI * 2) / (8 + Math.random() * 8);
    const length = config.length;
    const count = WindLine.POINTS;
    for (let i = 0; i < count; i++) {
      const share = i / (count - 1);
      const distance = share * length;
      const spread = share * config.spread;
      this.path[i * 3] = fanX + direction * distance;
      this.path[i * 3 + 1] =
        startY +
        (config.floor - startY) * share * share * config.sink +
        Math.sin(distance * frequency + phase) * 0.4 * spread;
      this.path[i * 3 + 2] =
        startZ + Math.cos(distance * frequency * 0.7 + phase) * spread;
    }
    line.setPath(this.path, Math.random);
    line.set('uThickness', config.thickness * (0.8 + 0.4 * strength));
    line.set('uOpacity', config.opacity);
    line.duration = config.duration * (1.3 - 0.5 * strength);
    line.elapsed = 0;
    line.available = false;
    line.mesh.visible = true;
  }
}
