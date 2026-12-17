import * as THREE from 'three';
import { BLOOD_MOON } from '../../../Config/bloodMoon';
import { CAMERA } from '../../../Config/camera';
import { SKY } from '../../../Config/sky';
import { WIND } from '../../../Config/wind';
import fragmentShader from '../../../Shaders/Clouds/clouds.frag';
import vertexShader from '../../../Shaders/Clouds/clouds.vert';
import type { SeasonCloudsConfig } from '../../../Types/seasons';
import type { MoonUniforms, SunUniforms } from '../../../Types/sky';
import type { WindState } from '../../../Types/wind';

export default class Clouds {
  private static readonly WIDTH_SEGMENTS = 48;
  private static readonly HEIGHT_SEGMENTS = 24;
  private static readonly DRIFT_WRAP = 2; // tiles; the warp samples at half scale, so drift wraps on two tiles

  private readonly noise: THREE.DataTexture;
  private readonly material: THREE.ShaderMaterial;
  private coverage: number; // season's cover, thinned on a blood moon

  public readonly mesh: THREE.Mesh;
  public readonly uniforms: {
    readonly uCloudsColor: THREE.IUniform<THREE.Color>;
    readonly uTime: THREE.IUniform<number>;
    readonly uCloudCoverage: THREE.IUniform<number>;
    readonly uCloudScale: THREE.IUniform<number>;
    readonly uCloudSpeed: THREE.IUniform<number>;
    readonly uCloudDrift: THREE.IUniform<THREE.Vector2>;
    readonly uCloudFloor: THREE.IUniform<number>;
  };

  public constructor(
    noise: ArrayBuffer,
    skyColors: {
      readonly uSkyColor: THREE.IUniform<THREE.Color>;
      readonly uHorizonColor: THREE.IUniform<THREE.Color>;
    },
    sun: SunUniforms,
    moon: MoonUniforms,
  ) {
    this.noise = Clouds.createNoise(noise);
    this.coverage = 0;
    this.uniforms = {
      uCloudsColor: { value: new THREE.Color() },
      uTime: { value: 0 },
      uCloudCoverage: { value: 0 },
      uCloudScale: { value: 0 },
      uCloudSpeed: { value: 0 },
      uCloudDrift: { value: new THREE.Vector2() },
      uCloudFloor: { value: 0 },
    };
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        ...this.uniforms,
        ...sun,
        ...moon,
        uSkyColor: skyColors.uSkyColor,
        uHorizonColor: skyColors.uHorizonColor,
        uCloudNoise: { value: this.noise },
        uCloudNoiseTile: { value: SKY.clouds.noiseTile },
        uDomeDepth: { value: CAMERA.far * SKY.clouds.depthShare },
      },
      transparent: true,
      side: THREE.BackSide,
      depthWrite: true,
    });
    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(
        SKY.clouds.radius,
        Clouds.WIDTH_SEGMENTS,
        Clouds.HEIGHT_SEGMENTS,
      ),
      this.material,
    );
    this.reset();
  }

  public update(
    time: number,
    delta: number,
    rotation: number,
    wind: WindState,
    bloodMoon: boolean,
  ): void {
    const uniforms = this.uniforms;
    uniforms.uTime.value = time;
    uniforms.uCloudCoverage.value =
      this.coverage * (bloodMoon ? BLOOD_MOON.clouds.coverage : 1);
    const { x: windX, y: windZ } = wind.prevailingDirection;
    const speedRatio = wind.sustainedSpeed / WIND.baseSpeed;
    const rate =
      uniforms.uCloudSpeed.value *
      SKY.clouds.driftRate *
      (1 + (speedRatio - 1) * WIND.cloudSpeedCoupling) *
      delta;
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    uniforms.uCloudDrift.value.x += (windX * cos - windZ * sin) * rate;
    uniforms.uCloudDrift.value.y += (windX * sin + windZ * cos) * rate;
    const wrap = SKY.clouds.noiseTile * Clouds.DRIFT_WRAP;
    uniforms.uCloudDrift.value.x %= wrap;
    uniforms.uCloudDrift.value.y %= wrap;
  }

  public applySeason({ coverage, scale, speed }: SeasonCloudsConfig): void {
    this.coverage = coverage;
    this.uniforms.uCloudScale.value = scale;
    this.uniforms.uCloudSpeed.value = speed;
  }

  public reset(): void {
    const { clouds } = SKY;
    this.coverage = clouds.coverage;
    this.uniforms.uCloudScale.value = clouds.scale;
    this.uniforms.uCloudSpeed.value = clouds.speed;
    this.uniforms.uCloudFloor.value = clouds.floor;
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.noise.dispose();
  }

  private static createNoise(buffer: ArrayBuffer): THREE.DataTexture {
    const size = SKY.clouds.noiseSize;
    const texture = new THREE.DataTexture(
      new Uint8Array(buffer),
      size,
      size,
      THREE.RGFormat,
    );
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }
}
