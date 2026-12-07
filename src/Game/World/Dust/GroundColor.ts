import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import { LAYERS } from '../../../Config/layers';
import { SNOW_COVER } from '../../../Config/trails';
import type { LandingDustSetup } from '../../../Types/dust';
import { renderOffscreen } from '../../Utils/offscreen';
import type HeightField from '../Terrain/HeightField';

interface NoisePixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
}

export default class GroundColor {
  private static readonly PROBE_HALF = 0.1; // m, half width of the probe's view square
  private static readonly PROBE_HEIGHT = 20; // m above the ground the probe looks down from
  private static readonly SNOW_DETAIL = 3.7; // second snow noise tap scale, as in snowCoverage.glsl
  private static readonly SNOW_DETAIL_OFFSET = { x: 0.31, z: 0.67 };

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly heightField: HeightField;
  private readonly probeSwitch: THREE.IUniform<number>;
  private readonly snow: LandingDustSetup['snow'];
  private readonly snowMask: THREE.IUniform<THREE.Vector2>;
  private readonly noise: THREE.Texture;
  private readonly isInHall: () => boolean;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly camera: THREE.OrthographicCamera;
  private readonly pixel: Float32Array;
  private readonly savedClearColor: THREE.Color;
  private readonly snowColor: THREE.Color;
  private readonly white: THREE.Color;
  private noisePixels: NoisePixels | null | undefined; // read once on the first snowy landing

  public constructor(setup: LandingDustSetup) {
    const half = GroundColor.PROBE_HALF;
    this.renderer = setup.renderer;
    this.scene = setup.scene;
    this.heightField = setup.heightField;
    this.probeSwitch = setup.terrainProbe;
    this.snow = setup.snow;
    this.snowMask = setup.snowMask;
    this.noise = setup.noise;
    this.isInHall = setup.isInHall;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType });
    this.camera = new THREE.OrthographicCamera(
      -half,
      half,
      half,
      -half,
      0.1,
      GroundColor.PROBE_HEIGHT * 3,
    );
    this.camera.layers.set(LAYERS.groundProbe);
    this.camera.rotation.set(-Math.PI / 2, 0, 0);
    this.pixel = new Float32Array(4);
    this.savedClearColor = new THREE.Color();
    this.snowColor = new THREE.Color(SNOW_COVER.color);
    this.white = new THREE.Color(1, 1, 1);
    this.noisePixels = undefined;
  }

  public sample(x: number, z: number, out: THREE.Color): number {
    const probed = this.isInHall() ? null : this.probe(x, z, out);
    if (probed === null) {
      out.set(LANDING_DUST.fallbackColor);
      return 0;
    }
    let grass = probed;
    const snow = this.heightField.isRockSlope(x, z) ? 0 : this.snowAt(x, z);
    if (snow > 0) {
      out.lerp(this.snowColor, snow);
      grass *= 1 - snow;
    }
    out.lerp(this.white, LANDING_DUST.dustLighten);
    return grass;
  }

  public warmUp(x: number, z: number): void {
    this.probe(x, z, this.snowColor.clone());
    this.readNoise();
  }

  public destroy(): void {
    this.target.dispose();
  }

  private probe(x: number, z: number, out: THREE.Color): number | null {
    this.camera.position.set(
      x,
      this.heightField.getHeight(x, z) + GroundColor.PROBE_HEIGHT,
      z,
    );
    this.camera.updateMatrixWorld();
    this.pixel[3] = 0;
    this.probeSwitch.value = 1;
    renderOffscreen(
      this.renderer,
      this.scene,
      this.camera,
      this.target,
      0x000000,
      this.savedClearColor,
      0,
    );
    this.probeSwitch.value = 0;
    this.renderer.readRenderTargetPixels(this.target, 0, 0, 1, 1, this.pixel);
    const [red = 0, green = 0, blue = 0, alpha = 0] = this.pixel;
    if (alpha < 0.5) return null;
    out.setRGB(red, green, blue);
    return THREE.MathUtils.clamp(alpha - 1, 0, 1);
  }

  private snowAt(x: number, z: number): number {
    const snow = this.snow();
    if (!snow?.enabled || !(snow.opacity > 0.01)) return 0;
    const pixels = this.readNoise();
    if (!pixels) return 0;
    const { x: scale, y: threshold } = this.snowMask.value;
    const detail = GroundColor.SNOW_DETAIL;
    const offset = GroundColor.SNOW_DETAIL_OFFSET;
    const noise =
      this.tap(pixels, x * scale, z * scale, 0) * 0.6 +
      this.tap(
        pixels,
        x * scale * detail + offset.x,
        z * scale * detail + offset.z,
        1,
      ) *
        0.4;
    return (
      THREE.MathUtils.smoothstep(noise, threshold - 0.1, threshold + 0.12) *
      Math.min(1, snow.opacity)
    );
  }

  private readNoise(): NoisePixels | null {
    if (this.noisePixels !== undefined) return this.noisePixels;
    const image = this.noise.image as CanvasImageSource & {
      width?: number;
      height?: number;
    };
    const width = image.width ?? 0;
    const height = image.height ?? 0;
    if (!width || !height) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      this.noisePixels = null;
      return null;
    }
    context.drawImage(image, 0, 0);
    this.noisePixels = {
      data: context.getImageData(0, 0, width, height).data,
      width,
      height,
    };
    return this.noisePixels;
  }

  private tap(
    pixels: NoisePixels,
    u: number,
    v: number,
    channel: number,
  ): number {
    const { width, height } = pixels;
    const wrappedV = v - Math.floor(v);
    const fx = (u - Math.floor(u)) * width - 0.5;
    const fy = (this.noise.flipY ? 1 - wrappedV : wrappedV) * height - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const top =
      this.texel(pixels, x0, y0, channel) +
      (this.texel(pixels, x0 + 1, y0, channel) -
        this.texel(pixels, x0, y0, channel)) *
        tx;
    const bottom =
      this.texel(pixels, x0, y0 + 1, channel) +
      (this.texel(pixels, x0 + 1, y0 + 1, channel) -
        this.texel(pixels, x0, y0 + 1, channel)) *
        tx;
    return top + (bottom - top) * ty;
  }

  private texel(
    pixels: NoisePixels,
    x: number,
    y: number,
    channel: number,
  ): number {
    const { data, width, height } = pixels;
    const wrappedX = THREE.MathUtils.euclideanModulo(x, width);
    const wrappedY = THREE.MathUtils.euclideanModulo(y, height);
    return (data[(wrappedY * width + wrappedX) * 4 + channel] ?? 0) / 255;
  }
}
