import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import noise from '../../../Shaders/Shrine/noise.glsl';
import fragmentShader from '../../../Shaders/Torch/flame.frag';
import vertexShader from '../../../Shaders/Torch/flame.vert';

export default class TorchFlame {
  private static readonly ORDER = 10;
  private static readonly FLICKER_BASE = 0.95;
  private static readonly MAX_SPEED = 20;
  private static readonly MAX_STEP = 1 / 30; // s, keeps the spring stable on slow frames

  private readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly light: THREE.PointLight;
  private readonly uniforms: {
    readonly uFlow: THREE.IUniform<number>;
    readonly uGust: THREE.IUniform<number>;
    readonly uStretch: THREE.IUniform<number>;
    readonly uGlow: THREE.IUniform<number>;
    readonly uLean: THREE.IUniform<THREE.Vector3>;
    readonly uShare: THREE.IUniform<THREE.Vector2>;
  };
  private readonly previous: THREE.Vector3;
  private readonly speed: THREE.Vector3;
  private readonly pull: THREE.Vector3;
  private readonly swing: THREE.Vector3;
  private time: number;

  public glow: number;
  public flicker: number;

  public constructor(scene: THREE.Scene) {
    const { size, foot, clear, core, body, rim } = TORCH.flame;
    this.uniforms = {
      uFlow: { value: 0 },
      uGust: { value: 0 },
      uStretch: { value: 1 },
      uGlow: { value: 0 },
      uLean: { value: new THREE.Vector3() },
      uShare: { value: new THREE.Vector2(1, 1) },
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader: noise + fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        side: THREE.DoubleSide,
        uniforms: {
          ...this.uniforms,
          uSize: { value: new THREE.Vector2(...size) },
          uFoot: { value: foot },
          uClear: { value: clear },
          uCore: { value: new THREE.Vector3(...core) },
          uBody: { value: new THREE.Vector3(...body) },
          uRim: { value: new THREE.Vector3(...rim) },
        },
      }),
    );
    this.mesh.name = 'TorchFlame';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = TorchFlame.ORDER;
    this.mesh.visible = false;
    const { color, distance, decay } = TORCH.light;
    this.light = new THREE.PointLight(color, 0, distance, decay);
    this.previous = new THREE.Vector3();
    this.speed = new THREE.Vector3();
    this.pull = new THREE.Vector3();
    this.swing = new THREE.Vector3();
    this.time = 0;
    this.glow = 0;
    this.flicker = 1;
    scene.add(this.mesh, this.light);
  }

  public update(
    delta: number,
    spot: THREE.Vector3,
    isBurning: boolean,
    wetness: number,
  ): void {
    const { glowRate, shown, light, rain } = TORCH;
    this.glow = THREE.MathUtils.damp(
      this.glow,
      isBurning ? 1 : 0,
      isBurning ? glowRate.rise : glowRate.fall,
      delta,
    );
    this.updateSwing(delta, spot);
    this.mesh.visible = this.glow > shown;
    if (!this.mesh.visible) {
      this.light.intensity = 0;
      return;
    }
    this.updateFlow(delta);
    this.flicker = TorchFlame.FLICKER_BASE;
    this.flicker +=
      (this.uniforms.uStretch.value - 1) * TORCH.flame.stretchLight;
    this.flicker *= THREE.MathUtils.lerp(1, rain.light, wetness);
    this.uniforms.uShare.value.set(
      THREE.MathUtils.lerp(1, rain.torch[0], wetness),
      THREE.MathUtils.lerp(1, rain.torch[1], wetness),
    );
    this.mesh.position.copy(spot);
    this.mesh.position.y += rain.torchLift * wetness;
    this.light.position.copy(spot);
    this.light.position.y += light.lift;
    this.light.intensity = light.intensity * this.glow * this.flicker;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.light.removeFromParent();
    this.light.dispose();
  }

  private updateFlow(delta: number): void {
    const { uFlow, uGust, uStretch, uGlow } = this.uniforms;
    const { flow, stretch } = TORCH.flame;
    this.time += delta;
    uFlow.value +=
      delta * THREE.MathUtils.lerp(flow.still, flow.moving, uGust.value);
    uGlow.value = this.glow;
    uStretch.value = 1;
    for (const [amplitude, rate, phase] of stretch)
      uStretch.value += Math.sin(this.time * rate + phase) * amplitude;
  }

  private updateSwing(delta: number, spot: THREE.Vector3): void {
    if (delta <= 0) return;
    const { trail, maxLean, spring, damping, gustSpeed, gustRate } =
      TORCH.flame;
    const { uLean, uGust } = this.uniforms;
    this.speed
      .subVectors(spot, this.previous)
      .divideScalar(delta)
      .clampLength(0, TorchFlame.MAX_SPEED);
    this.previous.copy(spot);
    const gust = Math.min(this.speed.length() / gustSpeed, 1);
    uGust.value = THREE.MathUtils.damp(uGust.value, gust, gustRate, delta);
    this.pull
      .copy(this.speed)
      .multiplyScalar(-trail)
      .clampLength(0, maxLean)
      .sub(uLean.value);
    const step = Math.min(delta, TorchFlame.MAX_STEP);
    this.swing
      .addScaledVector(this.pull, spring * step)
      .multiplyScalar(Math.exp(-damping * step));
    uLean.value.addScaledVector(this.swing, step);
  }
}
