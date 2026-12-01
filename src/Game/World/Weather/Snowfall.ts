import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import flake from '../../../Shaders/Patches/Snowfall/flake.glsl';
import type { DayPreset } from '../../../Types/dayNight';
import { rollRange } from '../../Utils/random';
import Shower from './Shower';

export default class Snowfall extends Shower {
  private static readonly CACHE_KEY = 'snowfall';

  private readonly velocities: Float32Array;
  private readonly windVelocity: THREE.Vector2;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.PointsMaterial;

  public readonly mesh: THREE.Points;

  public constructor() {
    super(WEATHER.snowfall);
    this.velocities = new Float32Array(WEATHER.snowfall.maxCount);
    this.windVelocity = new THREE.Vector2();
    this.geometry = this.createGeometry();
    this.material = Snowfall.createMaterial();
    this.mesh = new THREE.Points(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = WEATHER.snowfall.renderOrder;
    this.mesh.visible = false;
  }

  public get maxCount(): number {
    return WEATHER.snowfall.maxCount;
  }

  public update(
    focus: THREE.Vector3,
    preset: DayPreset,
    wind: THREE.Vector2,
    delta: number,
  ): void {
    this.updateCount(delta);
    if (!this.visible || this.count === 0) return;
    this.light(preset);
    this.windVelocity.copy(wind);
    this.fall(focus, delta);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  protected peakFor(duration: number): number {
    const { heavyChance, heavyPeak, lightPeak } = WEATHER.snowfall;
    const peak = Math.random() < heavyChance ? heavyPeak : lightPeak;
    const share =
      (duration - WEATHER.snowfall.duration.min) /
      WEATHER.snowfall.duration.range;
    return Math.floor(peak.min + share * peak.range);
  }

  protected onCountChanged(): void {
    this.geometry.setDrawRange(0, this.count);
  }

  protected setVisible(visible: boolean): void {
    this.visible = visible;
    this.mesh.visible = visible;
  }

  private light(preset: DayPreset): void {
    const { nightLevel, dayLuminance, referenceKeyIntensity, keyMix } =
      WEATHER.snowfall;
    const fog = preset.fogColor;
    const luminance = fog.r * 0.2126 + fog.g * 0.7152 + fog.b * 0.0722;
    const day = THREE.MathUtils.smoothstep(
      luminance,
      dayLuminance[0],
      dayLuminance[1],
    );
    const key = THREE.MathUtils.clamp(
      preset.keyLightIntensity / referenceKeyIntensity,
      0,
      1,
    );
    const level = THREE.MathUtils.lerp(nightLevel, 1, day * key);
    const color = this.material.color
      .setRGB(1, 1, 1)
      .lerp(preset.keyLightColor, keyMix);
    color.multiplyScalar(level / Math.max(color.r, color.g, color.b, 1e-4));
  }

  private fall(focus: THREE.Vector3, delta: number): void {
    const { radius, windDrift, respawnBelow, respawnHeight } = WEATHER.snowfall;
    const attribute = this.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const positions = attribute.array as Float32Array;
    const driftX = this.windVelocity.x * windDrift * delta;
    const driftZ = this.windVelocity.y * windDrift * delta;
    for (let i = 0; i < this.count; i++) {
      const index = i * 3;
      positions[index + 1] =
        (positions[index + 1] ?? 0) - (this.velocities[i] ?? 0) * delta;
      const x = (positions[index] ?? 0) + driftX;
      const z = (positions[index + 2] ?? 0) + driftZ;
      positions[index] = Shower.wrap(x - focus.x, radius) + focus.x;
      positions[index + 2] = Shower.wrap(z - focus.z, radius) + focus.z;
      if ((positions[index + 1] ?? 0) >= focus.y - respawnBelow) continue;
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * radius;
      positions[index] = focus.x + Math.cos(angle) * distance;
      positions[index + 1] = focus.y + rollRange(respawnHeight);
      positions[index + 2] = focus.z + Math.sin(angle) * distance;
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, this.count * 3);
    attribute.needsUpdate = true;
  }

  private createGeometry(): THREE.BufferGeometry {
    const { maxCount, radius, startHeight, fallSpeed } = WEATHER.snowfall;
    const positions = new Float32Array(maxCount * 3);
    for (let i = 0; i < maxCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * radius;
      positions[i * 3] = Math.cos(angle) * distance;
      positions[i * 3 + 1] = rollRange(startHeight);
      positions[i * 3 + 2] = Math.sin(angle) * distance;
      this.velocities[i] = rollRange(fallSpeed);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setDrawRange(0, 0);
    return geometry;
  }

  private static createMaterial(): THREE.PointsMaterial {
    const material = new THREE.PointsMaterial({
      size: WEATHER.snowfall.size,
      transparent: true,
      opacity: WEATHER.snowfall.opacity,
      depthWrite: false,
      sizeAttenuation: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_particle_fragment>',
        flake,
      );
    };
    material.customProgramCacheKey = () => Snowfall.CACHE_KEY;
    return material;
  }
}
