import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import type { DayPreset } from '../../../Types/dayNight';
import { rollRange } from '../../Utils/random';
import Shower from './Shower';

export default class Rain extends Shower {
  private static readonly VERTEX_FLOATS = 6; // two points per streak

  private readonly velocities: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.LineBasicMaterial;

  public readonly mesh: THREE.LineSegments;

  public constructor() {
    super(WEATHER.rain);
    this.velocities = new Float32Array(WEATHER.rain.maxCount);
    this.geometry = this.createGeometry();
    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: WEATHER.rain.opacity,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.LineSegments(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  public get maxCount(): number {
    return WEATHER.rain.maxCount;
  }

  public update(focus: THREE.Vector3, preset: DayPreset, delta: number): void {
    this.updateCount(delta);
    if (!this.visible || this.count === 0) return;
    this.tint(preset);
    this.fall(focus, delta);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  protected peakFor(duration: number): number {
    const { peak, peakDurationOffset, peakDurationScale } = WEATHER.rain;
    const share = (duration - peakDurationOffset) / peakDurationScale;
    return Math.floor(peak.min + share * peak.range);
  }

  protected onCountChanged(): void {
    this.geometry.setDrawRange(0, this.count * 2);
  }

  protected setVisible(visible: boolean): void {
    this.visible = visible;
    this.mesh.visible = visible;
  }

  private tint(preset: DayPreset): void {
    const { keyMix, lift, maxChannel, minChannel } = WEATHER.rain;
    const color = this.material.color
      .copy(preset.fogColor)
      .lerp(preset.keyLightColor, keyMix)
      .multiplyScalar(lift);
    const peak = Math.max(color.r, color.g, color.b);
    if (peak > maxChannel) color.multiplyScalar(maxChannel / peak);
    else if (peak > 0 && peak < minChannel)
      color.multiplyScalar(minChannel / peak);
  }

  private fall(focus: THREE.Vector3, delta: number): void {
    const { radius, streak, respawnBelow, respawnHeight } = WEATHER.rain;
    const attribute = this.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute;
    const positions = attribute.array as Float32Array;
    const stride = Rain.VERTEX_FLOATS;
    for (let i = 0; i < this.count; i++) {
      const top = i * stride;
      const bottom = top + 3;
      const drop = (this.velocities[i] ?? 0) * delta;
      positions[top + 1] = (positions[top + 1] ?? 0) - drop;
      positions[bottom + 1] = (positions[bottom + 1] ?? 0) - drop;
      const x = Shower.wrap((positions[top] ?? 0) - focus.x, radius) + focus.x;
      const z =
        Shower.wrap((positions[top + 2] ?? 0) - focus.z, radius) + focus.z;
      positions[top] = x;
      positions[top + 2] = z;
      positions[bottom] = x;
      positions[bottom + 2] = z;
      if ((positions[top + 1] ?? 0) >= focus.y - respawnBelow) continue;
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * radius;
      const spawnX = focus.x + Math.cos(angle) * distance;
      const spawnZ = focus.z + Math.sin(angle) * distance;
      const spawnY = focus.y + rollRange(respawnHeight);
      positions[top] = spawnX;
      positions[top + 1] = spawnY;
      positions[top + 2] = spawnZ;
      positions[bottom] = spawnX;
      positions[bottom + 1] = spawnY - streak;
      positions[bottom + 2] = spawnZ;
    }
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, this.count * stride);
    attribute.needsUpdate = true;
  }

  private createGeometry(): THREE.BufferGeometry {
    const { maxCount, radius, startHeight, streak, fallSpeed, brightness } =
      WEATHER.rain;
    const stride = Rain.VERTEX_FLOATS;
    const positions = new Float32Array(maxCount * stride);
    const colors = new Float32Array(maxCount * stride);
    for (let i = 0; i < maxCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * radius;
      const x = Math.cos(angle) * distance;
      const z = Math.sin(angle) * distance;
      const y = Math.random() * startHeight;
      this.velocities[i] = rollRange(fallSpeed);
      positions.set([x, y, z, x, y - streak, z], i * stride);
      const shade = rollRange(brightness);
      const blue = shade + WEATHER.rain.blueLift;
      colors.set([shade, shade, blue, shade, shade, blue], i * stride);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
