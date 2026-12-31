import * as THREE from 'three';
import { SNOW_COVER } from '../../../Config/trails';
import { WATER } from '../../../Config/water';
import type { SnowFieldSetup } from '../../../Types/trails';

interface NoisePixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

export default class SnowField {
  private static readonly DETAIL = { scale: 3.7, x: 0.31, z: 0.67 }; // second tap, as in snowCoverage.glsl
  private static readonly MOUND_DETAIL = { scale: 3.1, x: 0.37, z: 0.71 }; // second tap, as in mound.glsl
  private static readonly MOUND_GAIN = 1.54; // as in mound.glsl
  private static readonly LEAST_DEPTH = 0.02; // as in beginNormal.glsl
  private static readonly SLOPE_STEP = 0.75; // as in ground.glsl

  private readonly heightField: SnowFieldSetup['heightField'];
  private readonly snowMask: SnowFieldSetup['snowMask'];
  private readonly noise: THREE.Texture;
  private readonly isFloor: SnowFieldSetup['isFloor'];
  private readonly pixels: NoisePixels | null;

  public constructor(setup: SnowFieldSetup) {
    this.heightField = setup.heightField;
    this.snowMask = setup.snowMask;
    this.noise = setup.noise;
    this.isFloor = setup.isFloor;
    this.pixels = SnowField.readPixels(setup.noise);
  }

  public coverAt(x: number, z: number): number {
    const { x: scale, y: threshold } = this.snowMask.value;
    const { DETAIL } = SnowField;
    const noise =
      this.tap(x * scale, z * scale, 0) * 0.6 +
      this.tap(
        x * scale * DETAIL.scale + DETAIL.x,
        z * scale * DETAIL.scale + DETAIL.z,
        1,
      ) *
        0.4;
    return THREE.MathUtils.smoothstep(noise, threshold - 0.1, threshold + 0.12);
  }

  public depthAt(x: number, z: number): number {
    const cover = this.coverAt(x, z);
    if (cover <= 0 || this.isFloor(x, z)) return 0;
    const { smoothstep } = THREE.MathUtils;
    const { baseThickness, maxHeight, maxSlope } = SNOW_COVER;
    const { SLOPE_STEP, LEAST_DEPTH } = SnowField;
    const ground = this.heightField.getHeight(x, z);
    const east = this.heightField.getHeight(x + SLOPE_STEP, z);
    const south = this.heightField.getHeight(x, z + SLOPE_STEP);
    const rise = Math.hypot(east - ground, south - ground) / SLOPE_STEP;
    const thickness = THREE.MathUtils.clamp(
      baseThickness + this.moundAt(x, z),
      LEAST_DEPTH,
      maxHeight,
    );
    return (
      thickness *
      cover *
      (1 - smoothstep(rise, maxSlope * 0.7, maxSlope * 1.2)) *
      smoothstep(ground, WATER.level - 0.2, WATER.level + 0.1)
    );
  }

  private moundAt(x: number, z: number): number {
    const { noiseScale, noiseAmplitude } = SNOW_COVER;
    const { MOUND_DETAIL, MOUND_GAIN } = SnowField;
    const broad = this.tap(x * noiseScale, z * noiseScale, 0);
    const fine = this.tap(
      x * noiseScale * MOUND_DETAIL.scale + MOUND_DETAIL.x,
      z * noiseScale * MOUND_DETAIL.scale + MOUND_DETAIL.z,
      1,
    );
    return (broad - 0.5 + (fine - 0.5) * 0.3) * noiseAmplitude * MOUND_GAIN;
  }

  private tap(u: number, v: number, channel: number): number {
    const { pixels } = this;
    if (!pixels) return 0;
    const { lerp } = THREE.MathUtils;
    const wrappedV = v - Math.floor(v);
    const column = (u - Math.floor(u)) * pixels.width - 0.5;
    const row =
      (this.noise.flipY ? 1 - wrappedV : wrappedV) * pixels.height - 0.5;
    const left = Math.floor(column);
    const top = Math.floor(row);
    const along = column - left;
    return lerp(
      lerp(
        SnowField.texel(pixels, left, top, channel),
        SnowField.texel(pixels, left + 1, top, channel),
        along,
      ),
      lerp(
        SnowField.texel(pixels, left, top + 1, channel),
        SnowField.texel(pixels, left + 1, top + 1, channel),
        along,
      ),
      row - top,
    );
  }

  private static texel(
    { data, width, height }: NoisePixels,
    column: number,
    row: number,
    channel: number,
  ): number {
    const { euclideanModulo } = THREE.MathUtils;
    const pixel =
      euclideanModulo(row, height) * width + euclideanModulo(column, width);
    return (data[pixel * 4 + channel] ?? 0) / 255;
  }

  private static readPixels({ image }: THREE.Texture): NoisePixels | null {
    const { width, height } = image as HTMLImageElement;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(image as HTMLImageElement, 0, 0);
    const { data } = context.getImageData(0, 0, width, height);
    return { data, width, height };
  }
}
