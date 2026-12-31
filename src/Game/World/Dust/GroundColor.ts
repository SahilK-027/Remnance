import * as THREE from 'three';
import { LANDING_DUST } from '../../../Config/landingDust';
import { LAYERS } from '../../../Config/layers';
import { SNOW_COVER } from '../../../Config/trails';
import type { LandingDustSetup } from '../../../Types/dust';
import { renderOffscreen } from '../../Utils/offscreen';
import type HeightField from '../Terrain/HeightField';

export default class GroundColor {
  private static readonly PROBE_HALF = 0.1;
  private static readonly PROBE_HEIGHT = 20;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly heightField: HeightField;
  private readonly probeSwitch: THREE.IUniform<number>;
  private readonly snow: LandingDustSetup['snow'];
  private readonly isInHall: () => boolean;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly camera: THREE.OrthographicCamera;
  private readonly pixel: Float32Array;
  private readonly savedClearColor: THREE.Color;
  private readonly snowColor: THREE.Color;
  private readonly white: THREE.Color;

  public constructor(setup: LandingDustSetup) {
    const half = GroundColor.PROBE_HALF;
    this.renderer = setup.renderer;
    this.scene = setup.scene;
    this.heightField = setup.heightField;
    this.probeSwitch = setup.terrainProbe;
    this.snow = setup.snow;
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
  }

  public sample(x: number, z: number, out: THREE.Color): number {
    const probed = this.isInHall() ? null : this.probe(x, z, out);
    if (probed === null) {
      out.set(LANDING_DUST.fallbackColor);
      return 0;
    }
    let grass = probed;
    const snow = this.heightField.isRockSlope(x, z)
      ? 0
      : (this.snow()?.coverAt(x, z) ?? 0);
    if (snow > 0) {
      out.lerp(this.snowColor, snow);
      grass *= 1 - snow;
    }
    out.lerp(this.white, LANDING_DUST.dustLighten);
    return grass;
  }

  public paint(color: number, out: THREE.Color): number {
    out.setHex(color).lerp(this.white, LANDING_DUST.dustLighten);
    return 0;
  }

  public warmUp(x: number, z: number): void {
    this.probe(x, z, this.snowColor.clone());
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
}
