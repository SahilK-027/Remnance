import * as THREE from 'three';
import { WATER } from '../../../Config/water';
import { WEATHER } from '../../../Config/weather';
import fragmentShader from '../../../Shaders/Weather/Leaves/leaf.frag';
import vertexShader from '../../../Shaders/Weather/Leaves/leaf.vert';
import type { DayPreset } from '../../../Types/dayNight';
import type { Season } from '../../../Types/seasons';
import type { WindState } from '../../../Types/wind';
import { stepToward } from '../../Utils/smoothing';
import type HeightField from '../Terrain/HeightField';
import Trees from '../Trees/Trees';
import LeafBurst from './LeafBurst';

export default class FallingLeaves {
  private static readonly PARKED_Y = -10000;
  private static readonly PARKED_BELOW = -9000; // y under which a leaf counts as parked
  private static readonly FALLING = 0;
  private static readonly SETTLED_LAND = 1;
  private static readonly SETTLED_WATER = 2;
  private static readonly SIZE_SCALE = 0.5; // point size share of the drawing buffer height
  private static readonly SPIN_RANGE = 3.2; // rad/s
  private static readonly WATER_DRIFT = 0.08; // share of wind a floating leaf follows
  private static readonly SETTLE_ZONE = 2; // m above Inyo's feet where landing is checked
  private static readonly LOST_BELOW = 60; // m under Inyo where a falling leaf is recycled

  private readonly heightField: HeightField;
  private readonly trees: Trees;
  private readonly emitters: Float32Array; // x, top, z, radius
  private readonly velocities: Float32Array; // m/s down
  private readonly swayPhase: Float32Array;
  private readonly swayFrequency: Float32Array; // rad/s
  private readonly swayAmplitude: Float32Array;
  private readonly drag: Float32Array; // share of wind caught
  private readonly dwell: Float32Array; // s before falling again
  private readonly settleTime: Float32Array; // s settled
  private readonly settleLife: Float32Array; // s this landing lasts
  private readonly states: Uint8Array;
  private readonly ramp: Float32Array; // shadow, mid, highlight rgb of the tree a leaf falls from
  private readonly geometry: THREE.BufferGeometry;
  private readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly alphas: Float32Array;
  private readonly settledFlags: Float32Array; // 0 falling, else the surface it lies on
  private readonly dirtyAttributes: readonly THREE.BufferAttribute[];
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: {
    readonly uTime: THREE.IUniform<number>;
    readonly uSize: THREE.IUniform<number>;
    readonly uOpacity: THREE.IUniform<number>;
    readonly uLightColor: THREE.IUniform<THREE.Color>;
    readonly uAmbientColor: THREE.IUniform<THREE.Color>;
    readonly uLightIntensity: THREE.IUniform<number>;
  };
  private emitterCount: number;
  private emitterTimer: number; // s
  private currentCount: number; // fractional, ramps toward targetCount
  private time: number; // s
  private season: Season; // picks the colour of leaves from trees without a crown palette

  public readonly mesh: THREE.Points;
  public readonly burst: LeafBurst; // leaves a hit shakes loose, any season
  public enabled: boolean;
  public targetCount: number;
  public count: number;

  public constructor(heightField: HeightField, trees: Trees) {
    const { maxCount, maxEmitters, opacity, renderOrder } =
      WEATHER.fallingLeaves;
    this.heightField = heightField;
    this.trees = trees;
    this.emitters = new Float32Array(maxEmitters * Trees.EMITTER_STRIDE);
    this.velocities = new Float32Array(maxCount);
    this.swayPhase = new Float32Array(maxCount);
    this.swayFrequency = new Float32Array(maxCount);
    this.swayAmplitude = new Float32Array(maxCount);
    this.drag = new Float32Array(maxCount);
    this.dwell = new Float32Array(maxCount);
    this.settleTime = new Float32Array(maxCount);
    this.settleLife = new Float32Array(maxCount);
    this.states = new Uint8Array(maxCount);
    this.ramp = new Float32Array(9);
    this.geometry = this.createGeometry();
    const attribute = (name: string): THREE.BufferAttribute =>
      this.geometry.getAttribute(name) as THREE.BufferAttribute;
    this.dirtyAttributes = ['position', 'aColor', 'aAlpha', 'aSettled'].map(
      attribute,
    );
    this.positions = attribute('position').array as Float32Array;
    this.colors = attribute('aColor').array as Float32Array;
    this.alphas = attribute('aAlpha').array as Float32Array;
    this.settledFlags = attribute('aSettled').array as Float32Array;
    this.uniforms = {
      uTime: { value: 0 },
      uSize: { value: 1 },
      uOpacity: { value: opacity },
      uLightColor: { value: new THREE.Color(1, 1, 1) },
      uAmbientColor: { value: new THREE.Color(0.25, 0.25, 0.3) },
      uLightIntensity: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
    this.burst = new LeafBurst(
      this.material,
      trees,
      heightField,
      (colors, index, palette) => {
        this.paint(colors, index, palette);
      },
    );
    this.emitterCount = 0;
    this.emitterTimer = 0;
    this.currentCount = 0;
    this.time = 0;
    this.season = 'spring';
    this.enabled = false;
    this.targetCount = 0;
    this.count = 0;
  }

  public resize(height: number, dpr: number): void {
    this.uniforms.uSize.value = height * dpr * FallingLeaves.SIZE_SCALE;
  }

  public setSeason(season: Season): void {
    this.season = season;
  }

  public enable(focus: THREE.Vector3): void {
    this.enabled = true;
    this.refreshEmitters(focus);
    this.targetCount = WEATHER.fallingLeaves.baseCount;
    this.mesh.visible = true;
  }

  public disable(): void {
    this.enabled = false;
    this.targetCount = 0;
  }

  public update(
    focus: THREE.Vector3,
    preset: DayPreset,
    wind: WindState,
    delta: number,
  ): void {
    const settings = WEATHER.fallingLeaves;
    this.time += delta;
    this.uniforms.uTime.value = this.time;
    this.light(preset);
    this.burst.update(delta);
    this.emitterTimer += delta;
    if (this.emitterTimer >= settings.emitterRefreshInterval) {
      this.emitterTimer = 0;
      this.refreshEmitters(focus);
    }
    const windShare = THREE.MathUtils.clamp(
      wind.speed / 10 + wind.gust * 0.45,
      0,
      1,
    );
    if (this.enabled) {
      const desired = THREE.MathUtils.lerp(
        settings.baseCount,
        settings.gustCount,
        windShare,
      );
      this.targetCount = Math.floor(
        Math.min(desired, this.emitterCount * settings.perCanopyMax),
      );
    }
    this.updateCount(delta);
    if (!this.mesh.visible) return;
    this.advance(focus, wind, windShare, delta);
  }

  public destroy(): void {
    this.burst.destroy();
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private updateCount(delta: number): void {
    if (this.currentCount === this.targetCount) return;
    this.currentCount = stepToward(
      this.currentCount,
      this.targetCount,
      WEATHER.fallingLeaves.transitionSpeed * delta,
    );
    this.count = Math.floor(this.currentCount);
    this.geometry.setDrawRange(0, this.count);
    if (this.count === 0 && this.targetCount === 0) this.mesh.visible = false;
  }

  private light(preset: DayPreset): void {
    const { referenceKeyIntensity } = WEATHER.fallingLeaves;
    this.uniforms.uLightColor.value.copy(preset.keyLightColor);
    this.uniforms.uAmbientColor.value
      .copy(preset.fillLightColor)
      .multiplyScalar(
        THREE.MathUtils.clamp(preset.fillLightIntensity * 0.45, 0.04, 0.6),
      );
    this.uniforms.uLightIntensity.value = THREE.MathUtils.clamp(
      preset.keyLightIntensity / referenceKeyIntensity,
      0.06,
      1.25,
    );
  }

  private refreshEmitters(focus: THREE.Vector3): void {
    this.emitterCount = this.trees.collectLeafEmitters(
      focus.x,
      focus.z,
      WEATHER.fallingLeaves.radius,
      this.emitters,
    );
  }

  private advance(
    focus: THREE.Vector3,
    wind: WindState,
    windShare: number,
    delta: number,
  ): void {
    const settings = WEATHER.fallingLeaves;
    const { positions } = this;
    const windX = wind.direction.x * wind.speed;
    const windZ = wind.direction.y * wind.speed;
    const sway = 0.55 + windShare * 0.9;
    const windDrag = 0.3 + windShare * 0.25;
    const cullSq = settings.radius * settings.radius;
    const time = this.time;
    for (let i = 0; i < this.count; i++) {
      const index = i * 3;
      if ((positions[index + 1] ?? 0) < FallingLeaves.PARKED_BELOW) {
        if ((this.dwell[i] ?? 0) > 0) {
          this.dwell[i] = (this.dwell[i] ?? 0) - delta;
          continue;
        }
        if (this.emitterCount > 0) this.respawn(i);
        continue;
      }
      const x = positions[index] ?? 0;
      const z = positions[index + 2] ?? 0;
      const dx = x - focus.x;
      const dz = z - focus.z;
      if (dx * dx + dz * dz > cullSq) {
        this.respawn(i);
        continue;
      }
      if (this.states[i] !== FallingLeaves.FALLING) {
        this.settle(i, windX, windZ, delta);
        continue;
      }
      positions[index + 1] =
        (positions[index + 1] ?? 0) - (this.velocities[i] ?? 0) * delta;
      const phase = this.swayPhase[i] ?? 0;
      const frequency = this.swayFrequency[i] ?? 0;
      const amplitude = sway * (this.swayAmplitude[i] ?? 0);
      const caught = windDrag * (this.drag[i] ?? 0);
      const turbulence =
        Math.sin(x * 0.08 + time * 0.6) * Math.cos(z * 0.07 - time * 0.45);
      positions[index] =
        x +
        (windX * caught +
          Math.sin(time * frequency + phase) * amplitude +
          turbulence * amplitude * 0.5) *
          delta;
      positions[index + 2] =
        z +
        (windZ * caught +
          Math.cos(time * frequency * 0.83 + phase) * amplitude +
          turbulence * amplitude * 0.4) *
          delta;
      const y = positions[index + 1] ?? 0;
      if (y <= focus.y + FallingLeaves.SETTLE_ZONE) {
        this.land(i);
      }
      if ((positions[index + 1] ?? 0) < focus.y - FallingLeaves.LOST_BELOW) {
        this.respawn(i);
      }
    }
    for (const attribute of this.dirtyAttributes) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  private land(i: number): void {
    const { positions, alphas, settledFlags } = this;
    const settings = WEATHER.fallingLeaves;
    const index = i * 3;
    const ground = this.heightField.getHeight(
      positions[index] ?? 0,
      positions[index + 2] ?? 0,
    );
    const onWater = ground < WATER.level;
    const surface = onWater ? WATER.level : ground;
    if ((positions[index + 1] ?? 0) > surface + 0.05) return;
    if (!onWater && Math.random() >= settings.settleChance) {
      this.retire(i);
      return;
    }
    positions[index + 1] = surface + (onWater ? 0.03 : 0.06);
    this.states[i] = onWater
      ? FallingLeaves.SETTLED_WATER
      : FallingLeaves.SETTLED_LAND;
    this.settleTime[i] = 0;
    this.settleLife[i] =
      (onWater ? settings.waterSettleLife : settings.settleLife) *
      (0.6 + Math.random() * 0.8);
    settledFlags[i] = this.states[i] ?? 0;
    alphas[i] = 1;
  }

  private settle(i: number, windX: number, windZ: number, delta: number): void {
    const { positions, alphas } = this;
    this.settleTime[i] = (this.settleTime[i] ?? 0) + delta;
    const remaining = (this.settleLife[i] ?? 0) - (this.settleTime[i] ?? 0);
    if (remaining <= 0) {
      this.retire(i);
      return;
    }
    const fade = WEATHER.fallingLeaves.settleFade;
    alphas[i] = remaining < fade ? remaining / fade : 1;
    if (this.states[i] !== FallingLeaves.SETTLED_WATER) return;
    const index = i * 3;
    positions[index] =
      (positions[index] ?? 0) + windX * FallingLeaves.WATER_DRIFT * delta;
    positions[index + 2] =
      (positions[index + 2] ?? 0) + windZ * FallingLeaves.WATER_DRIFT * delta;
  }

  private respawn(i: number): void {
    const { positions, colors, alphas, settledFlags } = this;
    this.states[i] = FallingLeaves.FALLING;
    this.settleTime[i] = 0;
    alphas[i] = 1;
    settledFlags[i] = 0;
    const index = i * 3;
    if (this.emitterCount === 0) {
      positions[index + 1] = FallingLeaves.PARKED_Y;
      return;
    }
    const emitter =
      Math.floor(Math.random() * this.emitterCount) * Trees.EMITTER_STRIDE;
    const centerX = this.emitters[emitter] ?? 0;
    const top = this.emitters[emitter + 1] ?? 0;
    const centerZ = this.emitters[emitter + 2] ?? 0;
    const radius = this.emitters[emitter + 3] ?? 0;
    const angle = Math.random() * Math.PI * 2;
    const distance = radius * (0.35 + 0.65 * Math.sqrt(Math.random()));
    positions[index] = centerX + Math.cos(angle) * distance;
    positions[index + 1] = top - radius * (0.1 + Math.random() * 0.75);
    positions[index + 2] = centerZ + Math.sin(angle) * distance;
    this.paint(colors, index, this.emitters[emitter + 4] ?? -1);
  }

  private paint(colors: Float32Array, index: number, palette: number): void {
    const ramp = this.ramp;
    if (palette < 0) ramp.set(WEATHER.fallingLeaves.needleRamps[this.season]);
    else this.trees.writeCrownRamp(palette, ramp, 0);
    const tone = Math.pow(Math.random(), 0.75);
    const from = tone < 0.5 ? 0 : 3;
    const share = tone < 0.5 ? tone * 2 : (tone - 0.5) * 2;
    const channel = (offset: number): number => {
      const start = ramp[from + offset] ?? 0;
      return start + ((ramp[from + 3 + offset] ?? 0) - start) * share;
    };
    const warm = (Math.random() * 2 - 1) * 0.1;
    const jitter = 0.9 + Math.random() * 0.2;
    const red = channel(0) * (1 + warm * 0.9);
    const green = channel(1);
    const blue = channel(2) * (1 - warm * 1.4);
    colors[index] = THREE.MathUtils.clamp(red * jitter, 0, 1);
    colors[index + 1] = THREE.MathUtils.clamp(green * jitter, 0, 1);
    colors[index + 2] = THREE.MathUtils.clamp(blue * jitter, 0, 1);
  }

  private retire(i: number): void {
    const { positions, alphas, settledFlags } = this;
    const { dwellMin, dwellVar } = WEATHER.fallingLeaves;
    positions[i * 3 + 1] = FallingLeaves.PARKED_Y;
    this.states[i] = FallingLeaves.FALLING;
    this.settleTime[i] = 0;
    this.dwell[i] = dwellMin + Math.random() * dwellVar;
    alphas[i] = 1;
    settledFlags[i] = 0;
  }

  private createGeometry(): THREE.BufferGeometry {
    const { maxCount, sizeMin, sizeVar, fallSpeed, firstDwell } =
      WEATHER.fallingLeaves;
    const positions = new Float32Array(maxCount * 3);
    const sizes = new Float32Array(maxCount);
    const colors = new Float32Array(maxCount * 3);
    const spins = new Float32Array(maxCount);
    const phases = new Float32Array(maxCount);
    const alphas = new Float32Array(maxCount).fill(1);
    const settled = new Float32Array(maxCount);
    for (let i = 0; i < maxCount; i++) {
      positions[i * 3 + 1] = FallingLeaves.PARKED_Y;
      sizes[i] = sizeMin + Math.random() * sizeVar;
      this.velocities[i] = fallSpeed * (0.55 + Math.random() * 1.15);
      this.swayPhase[i] = Math.random() * Math.PI * 2;
      this.swayFrequency[i] = 0.85 + Math.random() * 1.9;
      this.swayAmplitude[i] = 0.5 + Math.random() * 1.1;
      this.drag[i] = 0.55 + Math.random();
      this.dwell[i] = Math.random() * firstDwell;
      colors.set([0.8, 0.5, 0.2], i * 3);
      spins[i] = (Math.random() * 2 - 1) * FallingLeaves.SPIN_RANGE;
      phases[i] = Math.random() * Math.PI * 2;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geometry.setAttribute('aSpin', new THREE.BufferAttribute(spins, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
    geometry.setAttribute('aSettled', new THREE.BufferAttribute(settled, 1));
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
