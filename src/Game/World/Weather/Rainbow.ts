import * as THREE from 'three';
import { WEATHER } from '../../../Config/weather';
import fragmentShader from '../../../Shaders/Weather/Rainbow/rainbow.frag';
import vertexShader from '../../../Shaders/Weather/Rainbow/rainbow.vert';
import type { DayPreset } from '../../../Types/dayNight';
import { rollRange } from '../../Utils/random';
import { stepToward } from '../../Utils/smoothing';

export default class Rainbow {
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: {
    readonly uOpacity: THREE.IUniform<number>;
    readonly uTime: THREE.IUniform<number>;
    readonly uDepthDistance: THREE.IUniform<number>;
    readonly uLight: THREE.IUniform<number>;
    readonly uTint: THREE.IUniform<THREE.Color>;
    readonly uHazeColor: THREE.IUniform<THREE.Color>;
    readonly uHazeMix: THREE.IUniform<number>;
    readonly uHorizonHaze: THREE.IUniform<number>;
  };
  private readonly lightTint: THREE.Color;
  private targetOpacity: number;
  private yaw: number;

  public readonly mesh: THREE.Mesh;
  public opacity: number;
  public count: number; // shown this year
  public active: boolean;
  public duration: number; // game h
  public elapsed: number; // game h

  public constructor() {
    const { hazeMix, horizonHaze, depthDistance, renderOrder } =
      WEATHER.rainbow;
    this.geometry = Rainbow.createGeometry();
    this.uniforms = {
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uDepthDistance: { value: depthDistance },
      uLight: { value: 1 },
      uTint: { value: new THREE.Color(1, 1, 1) },
      uHazeColor: { value: new THREE.Color() },
      uHazeMix: { value: hazeMix },
      uHorizonHaze: { value: horizonHaze },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.renderOrder = renderOrder;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.lightTint = new THREE.Color();
    this.targetOpacity = 0;
    this.yaw = 0;
    this.opacity = 0;
    this.count = 0;
    this.active = false;
    this.duration = 0;
    this.elapsed = 0;
  }

  public inWindow(hour: number): boolean {
    const { startHour, endHour } = WEATHER.rainbow;
    return hour >= startHour && hour < endHour;
  }

  public allowed(
    raining: boolean,
    wasRaining: boolean,
    hour: number,
    guarantee: boolean,
  ): boolean {
    if (this.count >= WEATHER.rainbow.maxPerYear) return false;
    if (!this.inWindow(hour)) return false;
    if (guarantee) return true;
    if (!raining && !wasRaining) return false;
    return Math.random() < WEATHER.rainbow.chance;
  }

  public start(hour: number, yaw: number, camera: THREE.Vector3): void {
    if (this.active) return;
    const { duration, endHour, endMargin, minDuration } = WEATHER.rainbow;
    this.active = true;
    this.elapsed = 0;
    this.duration = rollRange(duration);
    if (this.inWindow(hour)) {
      this.duration = Math.min(
        this.duration,
        Math.max(minDuration, endHour - hour - endMargin),
      );
    }
    this.targetOpacity = 1;
    this.count++;
    this.yaw = yaw;
    this.mesh.rotation.y = yaw;
    this.follow(camera);
    this.mesh.visible = true;
  }

  public stop(): void {
    if (!this.active) return;
    this.active = false;
    this.targetOpacity = 0;
  }

  public updateTiming(deltaHours: number): void {
    if (!this.active) return;
    this.elapsed += deltaHours;
    if (this.elapsed >= this.duration) this.stop();
  }

  public light(hour: number, preset: DayPreset, rain: number): void {
    if (!this.mesh.visible) return;
    const { lightFadeStart, endHour, rainDim, tintMix } = WEATHER.rainbow;
    const fade = THREE.MathUtils.clamp(
      (hour - lightFadeStart) / (endHour - lightFadeStart),
      0,
      1,
    );
    const daylight = 1 - fade * fade * (3 - 2 * fade);
    this.uniforms.uLight.value =
      daylight * (1 - rainDim * THREE.MathUtils.clamp(rain, 0, 1));
    const key = preset.keyLightColor;
    const peak = Math.max(key.r, key.g, key.b, 1e-3);
    this.lightTint.setRGB(key.r / peak, key.g / peak, key.b / peak);
    this.uniforms.uTint.value.setRGB(1, 1, 1).lerp(this.lightTint, tintMix);
    this.uniforms.uHazeColor.value.copy(preset.fogColor);
  }

  public update(camera: THREE.Vector3, delta: number): void {
    const { fadeSpeed, shimmerSpeed } = WEATHER.rainbow;
    this.uniforms.uTime.value += delta * shimmerSpeed;
    if (this.opacity !== this.targetOpacity) {
      this.opacity = stepToward(
        this.opacity,
        this.targetOpacity,
        fadeSpeed * delta,
      );
      this.uniforms.uOpacity.value = this.opacity;
      if (this.opacity === 0 && this.targetOpacity === 0) {
        this.mesh.visible = false;
      }
    }
    if (this.mesh.visible) this.follow(camera);
  }

  public destroy(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private follow(camera: THREE.Vector3): void {
    const { distance, heightOffset } = WEATHER.rainbow;
    this.mesh.position.set(
      camera.x + Math.sin(this.yaw) * distance,
      camera.y + heightOffset,
      camera.z + Math.cos(this.yaw) * distance,
    );
  }

  private static createGeometry(): THREE.BufferGeometry {
    const { radius, arc, segments, thickness, drop } = WEATHER.rainbow;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const lowered = radius * drop;
    for (let i = 0; i <= segments; i++) {
      const angle = -arc / 2 + (arc * i) / segments;
      const outer = radius + thickness;
      positions.push(
        Math.sin(angle) * radius,
        Math.cos(angle) * radius - lowered,
        0,
        Math.sin(angle) * outer,
        Math.cos(angle) * outer - lowered,
        0,
      );
      uvs.push(i / segments, 0, i / segments, 1);
    }
    for (let i = 0; i < segments; i++) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    return geometry;
  }
}
