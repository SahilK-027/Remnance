import * as THREE from 'three';
import { GLIDER } from '../../../Config/glider';
import fragmentShader from '../../../Shaders/Glider/trail.frag';
import vertexShader from '../../../Shaders/Glider/trail.vert';
import type { DayPreset } from '../../../Types/dayNight';
import type {
  GliderTrailParams,
  GliderTrailSetup,
} from '../../../Types/glider';
import AirTint from '../../World/WindLines/AirTint';
import GliderRibbon from './GliderRibbon';

export default class GliderTrail {
  private readonly rig: THREE.Object3D;
  private readonly airTint: AirTint;
  private readonly uniforms: Record<string, THREE.IUniform>;
  private readonly ribbons: readonly [GliderRibbon, GliderRibbon];
  private readonly leftTip: THREE.Vector3;
  private readonly rightTip: THREE.Vector3;
  private readonly tip: THREE.Vector3;
  private speedAlpha: number;
  private hasTips: boolean;

  public readonly params: GliderTrailParams;
  public readonly material: THREE.ShaderMaterial;

  public constructor(setup: GliderTrailSetup) {
    this.rig = setup.rig;
    this.airTint = new AirTint();
    this.params = GliderTrail.defaultParams();
    this.uniforms = {
      uColor: { value: this.airTint.color },
      uOpacity: { value: this.params.opacity },
      uAirScale: { value: 1 },
    };
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: true,
      defines: { FOG_PER_VERTEX: '' },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader,
    });
    Object.assign(this.material.uniforms, this.uniforms);
    this.ribbons = [
      new GliderRibbon(this.params, this.material, 0),
      new GliderRibbon(this.params, this.material, GLIDER.trail.ribbonGap),
    ];
    this.leftTip = new THREE.Vector3();
    this.rightTip = new THREE.Vector3();
    this.tip = new THREE.Vector3();
    this.speedAlpha = 0;
    this.hasTips = false;

    setup.scene.add(this.ribbons[0].mesh, this.ribbons[1].mesh);
  }

  public applyParams(): void {
    (this.uniforms.uOpacity as THREE.IUniform<number>).value =
      this.params.opacity;
  }

  public resetParams(): void {
    Object.assign(this.params, GliderTrail.defaultParams());
    this.applyParams();
  }

  public update(
    delta: number,
    emitting: boolean,
    speed: number,
    cameraPosition: THREE.Vector3,
    preset: DayPreset,
    wetness: number,
  ): void {
    const { speedFadeLow, speedFadeHigh } = this.params;
    const wanted = emitting
      ? THREE.MathUtils.clamp(
          (speed - speedFadeLow) / (speedFadeHigh - speedFadeLow),
          0,
          1,
        )
      : 0;
    this.speedAlpha +=
      (wanted - this.speedAlpha) *
      Math.min(1, GLIDER.trail.speedFadeRate * delta);

    const [left, right] = this.ribbons;
    if (emitting) {
      if (!this.hasTips) this.findTips();
      const [x, y, z] = this.params.tipTrim;
      const { leftTip, rightTip, tip } = this;
      tip.set(leftTip.x - x, leftTip.y + y, leftTip.z + z);
      left.emit(this.rig.localToWorld(tip));
      tip.set(rightTip.x + x, rightTip.y + y, rightTip.z + z);
      right.emit(this.rig.localToWorld(tip));
    }

    if (emitting || left.hasTrail || right.hasTrail) {
      this.airTint.update(preset, wetness);
      (this.uniforms.uAirScale as THREE.IUniform<number>).value =
        this.airTint.opacity;
    }

    left.update(delta, cameraPosition, this.speedAlpha);
    right.update(delta, cameraPosition, this.speedAlpha);
  }

  public destroy(): void {
    for (const ribbon of this.ribbons) ribbon.destroy();
    this.material.dispose();
  }

  private findTips(): void {
    const bounds = new THREE.Box3();
    const meshBounds = new THREE.Box3();
    const toRig = new THREE.Matrix4().copy(this.rig.matrixWorld).invert();
    const relative = new THREE.Matrix4();
    this.rig.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const geometry = child.geometry as THREE.BufferGeometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox) return;
      relative.multiplyMatrices(toRig, child.matrixWorld);
      meshBounds.copy(geometry.boundingBox).applyMatrix4(relative);
      bounds.union(meshBounds);
    });
    if (bounds.isEmpty()) return;
    const middle = (bounds.min.y + bounds.max.y) * 0.5;
    this.leftTip.set(bounds.min.x, middle, bounds.min.z);
    this.rightTip.set(bounds.max.x, middle, bounds.min.z);
    this.hasTips = true;
  }

  private static defaultParams(): GliderTrailParams {
    const { width, drift, lifetime, speedFadeLow, speedFadeHigh, opacity } =
      GLIDER.trail;
    return {
      tipTrim: [...GLIDER.trail.tipTrim],
      width,
      drift,
      lifetime,
      speedFadeLow,
      speedFadeHigh,
      opacity,
    };
  }
}
