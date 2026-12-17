import * as THREE from 'three';
import { AURORA } from '../../../Config/aurora';
import { SKY } from '../../../Config/sky';
import fragmentShader from '../../../Shaders/Sky/sky.frag';
import vertexShader from '../../../Shaders/Sky/sky.vert';
import type { SkyCelestial } from '../../../Types/celestial';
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
    readonly uMoonTexture: THREE.IUniform<THREE.Texture>;
    readonly uAuroraIntensity: THREE.IUniform<number>;
    readonly uAuroraTimeRotation: THREE.IUniform<THREE.Matrix2>;
  };
  private readonly moonTexture: THREE.Texture;
  private readonly moonBloodTexture: THREE.Texture;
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
      uMoonTexture: { value: setup.moonTexture },
      uAuroraIntensity: { value: 0 },
      uAuroraTimeRotation: { value: new THREE.Matrix2() },
    };
    this.moonTexture = setup.moonTexture;
    this.moonBloodTexture = setup.moonBloodTexture;
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...this.uniforms,
        ...this.sun.uniforms,
        ...this.moon.uniforms,
        ...this.stars.uniforms,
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
    this.group.add(this.mesh, this.clouds.mesh, this.sun.mesh);
    this.time = 0;
    this.rotation = 0;
    this.rotationSpeed = SKY.rotationSpeed;
  }

  public update(
    cameraPosition: THREE.Vector3,
    dayNight: DayNight,
    celestial: SkyCelestial,
    delta: number,
    wind: WindState,
  ): void {
    this.time += delta;
    this.rotation =
      (this.rotation + delta * this.rotationSpeed) % (Math.PI * 2);
    this.group.position.copy(cameraPosition);
    this.mesh.rotation.y = this.rotation;
    this.clouds.mesh.rotation.y = this.rotation;

    const { current, hour, timing } = dayNight;
    this.uniforms.uSkyColor.value.copy(current.skyColor);
    this.uniforms.uHorizonColor.value.copy(current.horizonColor);
    this.uniforms.uTime.value = this.time;
    this.uniforms.uMoonTexture.value = celestial.bloodMoon
      ? this.moonBloodTexture
      : this.moonTexture;
    this.uniforms.uAuroraIntensity.value = AURORA.intensity * celestial.aurora;
    const angle = this.time * AURORA.timeRate * AURORA.speed;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.uniforms.uAuroraTimeRotation.value.set(cos, sin, -sin, cos);
    this.clouds.uniforms.uCloudsColor.value.copy(current.cloudsColor);

    this.sun.update(hour, timing);
    this.moon.update(
      hour,
      timing,
      celestial.moonNight,
      celestial.bloodMoon,
      this.rotation,
    );
    this.stars.update(hour, timing, celestial.bloodStars);
    this.clouds.update(
      this.time,
      delta,
      this.rotation,
      wind,
      celestial.bloodMoon,
    );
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
    this.sun.destroy();
  }
}
