import * as THREE from 'three';
import { TORCH } from '../../../Config/torch';
import { YUTA_CAMP } from '../../../Config/yuta';
import noise from '../../../Shaders/Shrine/noise.glsl';
import fragmentShader from '../../../Shaders/Torch/flame.frag';
import vertexShader from '../../../Shaders/Torch/flame.vert';

export default class CampFire {
  private static readonly ORDER = 10; // same as the torch flame

  private readonly uniforms: {
    readonly uFlow: THREE.IUniform<number>;
    readonly uStretch: THREE.IUniform<number>;
    readonly uShare: THREE.IUniform<THREE.Vector2>;
  };
  private readonly light: THREE.PointLight; // stays in the scene unlit, since a change in the light count recompiles every shader
  private time: number;

  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  public constructor(scene: THREE.Scene) {
    const { size, foot, clear } = YUTA_CAMP.fire;
    const { core, body, rim } = TORCH.flame;
    this.time = 0;
    this.uniforms = {
      uFlow: { value: 0 },
      uStretch: { value: 1 },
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
          uGust: { value: 0 },
          uGlow: { value: 1 },
          uLean: { value: new THREE.Vector3() },
          uSize: { value: new THREE.Vector2(...size) },
          uFoot: { value: foot },
          uClear: { value: clear },
          uCore: { value: new THREE.Vector3(...core) },
          uBody: { value: new THREE.Vector3(...body) },
          uRim: { value: new THREE.Vector3(...rim) },
        },
      }),
    );
    this.mesh.name = 'CampFire';
    this.mesh.renderOrder = CampFire.ORDER;
    const { color, intensity, distance, decay } = TORCH.light;
    this.light = new THREE.PointLight(color, intensity, distance, decay);
    scene.add(this.light);
  }

  public place(spot: THREE.Vector3): void {
    this.mesh.position.copy(spot);
    this.mesh.position.y += YUTA_CAMP.fire.lift;
    this.light.position.copy(spot);
    this.light.position.y += TORCH.light.lift;
  }

  public putOut(): void {
    this.mesh.visible = false;
    this.light.intensity = 0;
  }

  public update(delta: number, wetness: number): void {
    const { rain } = TORCH;
    const { flow, stretch, stretchLight } = TORCH.flame;
    this.time += delta;
    this.uniforms.uFlow.value += delta * flow.still;
    let height = 1;
    for (const [amplitude, rate, phase] of stretch)
      height += Math.sin(this.time * rate + phase) * amplitude;
    this.uniforms.uStretch.value = height;
    this.uniforms.uShare.value.set(
      THREE.MathUtils.lerp(1, rain.campFire[0], wetness),
      THREE.MathUtils.lerp(1, rain.campFire[1], wetness),
    );
    this.light.intensity =
      TORCH.light.intensity *
      (1 + (height - 1) * stretchLight) *
      THREE.MathUtils.lerp(1, rain.light, wetness);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.light.removeFromParent();
    this.light.dispose();
  }
}
