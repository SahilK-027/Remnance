import * as THREE from 'three';
import { SKY } from '../../../Config/sky';
import fragmentShader from '../../../Shaders/Sky/sky.frag';
import vertexShader from '../../../Shaders/Sky/sky.vert';
import type { SkySetup } from '../../../Types/sky';
import type { WindState } from '../../../Types/wind';
import Clouds from './Clouds';
import type DayNight from './DayNight';
import Moon from './Moon';
import Stars from './Stars';
import Sun from './Sun';

export default class Sky {
  private static readonly RENDER_ORDER = -100; // drawn first, pinned to the far plane

  private readonly material: THREE.ShaderMaterial;
  private readonly uniforms: {
    readonly uSkyColor: THREE.IUniform<THREE.Color>;
    readonly uHorizonColor: THREE.IUniform<THREE.Color>;
    readonly uTime: THREE.IUniform<number>;
  };
  private time: number; // s, sky clock for twinkle and cloud motion

  public readonly group: THREE.Group;
  public readonly mesh: THREE.Mesh;
  public readonly sun: Sun;
  public readonly moon: Moon;
  public readonly stars: Stars;
  public readonly clouds: Clouds;
  public rotation: number; // rad around y
  public rotationSpeed: number;

  public constructor(setup: SkySetup) {
    this.sun = new Sun();
    this.moon = new Moon();
    this.stars = new Stars();
    this.uniforms = {
      uSkyColor: { value: new THREE.Color() },
      uHorizonColor: { value: new THREE.Color() },
      uTime: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...this.uniforms,
        ...this.sun.uniforms,
        ...this.moon.uniforms,
        ...this.stars.uniforms,
        uMoonTexture: { value: setup.moonTexture },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(SKY.radius, SKY.segments, SKY.segments),
      this.material,
    );
    this.mesh.renderOrder = Sky.RENDER_ORDER;
    this.clouds = new Clouds(
      setup.cloudNoise,
      this.uniforms,
      this.sun.uniforms,
      this.moon.uniforms,
    );
    this.group = new THREE.Group();
    this.group.add(this.mesh, this.clouds.mesh);
    this.time = 0;
    this.rotation = 0;
    this.rotationSpeed = SKY.rotationSpeed;
  }

  public update(
    cameraPosition: THREE.Vector3,
    dayNight: DayNight,
    delta: number,
    wind: WindState,
  ): void {
    this.time += delta;
    this.rotation =
      (this.rotation + delta * this.rotationSpeed) % (Math.PI * 2);
    this.group.position.copy(cameraPosition);
    this.mesh.rotation.y = this.rotation;
    this.clouds.mesh.rotation.y = this.rotation;

    const { current, hour, timing, dayCount } = dayNight;
    this.uniforms.uSkyColor.value.copy(current.skyColor);
    this.uniforms.uHorizonColor.value.copy(current.horizonColor);
    this.uniforms.uTime.value = this.time;
    this.clouds.uniforms.uCloudsColor.value.copy(current.cloudsColor);

    this.sun.update(hour, timing);
    this.moon.update(hour, timing, dayCount, this.rotation);
    this.stars.update(hour, timing);
    this.clouds.update(this.time, delta, this.rotation, wind);
  }

  public reset(): void {
    this.rotationSpeed = SKY.rotationSpeed;
    this.sun.uniforms.uSunRadius.value = SKY.sun.radius;
    this.sun.uniforms.uSunGlowIntensity.value = SKY.sun.glowIntensity;
    this.moon.uniforms.uMoonRadius.value = SKY.moon.radius;
    this.stars.reset();
    this.clouds.reset();
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.clouds.destroy();
  }
}
