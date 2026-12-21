import * as THREE from 'three';
import { RING_TRIAL } from '../../../Config/ringTrial';
import fragmentShader from '../../../Shaders/RingTrial/updraft.frag';
import vertexShader from '../../../Shaders/RingTrial/updraft.vert';
import type { DayPreset } from '../../../Types/dayNight';
import type { TrialRingSpot } from '../../../Types/ringTrial';
import { seededRandom } from '../../Utils/random';
import AirTint from '../../World/WindLines/AirTint';

export default class RingUpdraft {
  private static readonly SEED = 9127;

  private readonly mesh: THREE.InstancedMesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly presence: THREE.InstancedBufferAttribute;
  private readonly uniforms: {
    uTime: THREE.IUniform<number>;
    uOpacity: THREE.IUniform<number>;
    uColor: THREE.IUniform<THREE.Color>;
  };
  private readonly airTint: AirTint; // the wind lines' own day, night and weather tint
  private readonly tint: THREE.Color;

  public constructor(spots: readonly TrialRingSpot[], parent: THREE.Object3D) {
    const { streaks, opacity, color } = RING_TRIAL.updraft;
    const count = spots.length * streaks;
    this.presence = new THREE.InstancedBufferAttribute(
      new Float32Array(count).fill(1),
      1,
    );
    this.uniforms = {
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uColor: { value: new THREE.Color(color) },
    };
    this.airTint = new AirTint();
    this.tint = new THREE.Color(color);
    this.material = this.createMaterial();
    this.mesh = new THREE.InstancedMesh(
      this.createGeometry(spots, count),
      this.material,
      count,
    );
    this.setMesh(parent);
  }

  public update(
    time: number,
    presences: readonly number[],
    preset: DayPreset,
    wetness: number,
  ): void {
    const { uniforms, airTint } = this;
    uniforms.uTime.value = time;
    airTint.update(preset, wetness);
    uniforms.uColor.value.copy(this.tint).multiply(airTint.color);
    uniforms.uOpacity.value = RING_TRIAL.updraft.opacity * airTint.opacity;
    const { streaks } = RING_TRIAL.updraft;
    const array = this.presence.array as Float32Array;
    let changed = false;
    for (const [ring, presence] of presences.entries()) {
      const start = ring * streaks;
      if (array[start] === presence) continue;
      array.fill(presence, start, start + streaks);
      changed = true;
    }
    if (changed) this.presence.needsUpdate = true;
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }

  private createGeometry(
    spots: readonly TrialRingSpot[],
    count: number,
  ): THREE.InstancedBufferGeometry {
    const { streaks, spread } = RING_TRIAL.updraft;
    const radius = RING_TRIAL.holeRadius;
    const centres = new Float32Array(count * 3);
    const across = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 4);
    const random = seededRandom(RingUpdraft.SEED);
    for (const [ring, spot] of spots.entries()) {
      const acrossX = Math.cos(spot.yaw);
      const acrossZ = -Math.sin(spot.yaw);
      for (let streak = 0; streak < streaks; streak++) {
        const index = ring * streaks + streak;
        centres.set([spot.x, spot.y, spot.z], index * 3);
        across.set([acrossX, 0, acrossZ], index * 3);
        seeds.set(
          [
            (random() * 2 - 1) * spread * radius * 0.7,
            (random() * 2 - 1) * 0.4,
            random(),
            random(),
          ],
          index * 4,
        );
      }
    }

    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    plane.dispose();
    geometry.instanceCount = count;
    geometry.setAttribute(
      'aCentre',
      new THREE.InstancedBufferAttribute(centres, 3),
    );
    geometry.setAttribute(
      'aAcross',
      new THREE.InstancedBufferAttribute(across, 3),
    );
    geometry.setAttribute(
      'aSeed',
      new THREE.InstancedBufferAttribute(seeds, 4),
    );
    this.presence.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aPresence', this.presence);
    return geometry;
  }

  private createMaterial(): THREE.ShaderMaterial {
    const { width, length, speed, height } = RING_TRIAL.updraft;
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
        ...this.uniforms,
        uWidth: { value: width },
        uColumn: { value: height * RING_TRIAL.holeRadius },
        uLength: { value: new THREE.Vector2(...length) },
        uSpeed: { value: new THREE.Vector2(...speed) },
      },
      vertexShader,
      fragmentShader,
    });
  }

  private setMesh(parent: THREE.Object3D): void {
    this.mesh.name = 'ringUpdraft';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 998;
    parent.add(this.mesh);
  }
}
