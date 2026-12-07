import * as THREE from 'three';
import surfaceNoise from '../../Shaders/Chunks/surfaceNoise.glsl';
import veilFragment from '../../Shaders/Shrine/fluidVeil.frag';
import veilVertex from '../../Shaders/Shrine/fluidVeil.vert';
import type { FluidVeilConfig } from '../../Types/shrines';

export default class FluidVeil {
  private readonly ease: number; // per s the veil closes on in or out
  private readonly material: THREE.ShaderMaterial;
  private readonly depth: THREE.IUniform<number>;
  private readonly strength: THREE.IUniform<number>;
  private readonly time: THREE.IUniform<number>;
  private readonly light: THREE.IUniform<number>;

  public readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; // screen-filling, drawn last while the camera is under the surface

  public constructor(body: number, deep: number, config: FluidVeilConfig) {
    const { opacity, ease, renderOrder } = config;
    this.ease = ease;
    this.depth = { value: 0 };
    this.strength = { value: 0 };
    this.time = { value: 0 };
    this.light = { value: 1 };
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uBody: { value: new THREE.Color(body) },
        uDeep: { value: new THREE.Color(deep) },
        uDepth: this.depth,
        uStrength: this.strength,
        uOpacity: { value: opacity },
        uTime: this.time,
        uLight: this.light,
      },
      vertexShader: veilVertex,
      fragmentShader: `${surfaceNoise}\n${veilFragment}`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = renderOrder;
    this.mesh.visible = false;
  }

  public set daylight(light: number) {
    this.light.value = light;
  }

  public update(depth: number, delta: number): void {
    const target = depth > 0 ? 1 : 0;
    const step = Math.min(1, this.ease * delta);
    this.strength.value += (target - this.strength.value) * step;
    this.depth.value = Math.max(depth, 0);
    this.time.value += delta;
    this.mesh.visible = this.strength.value > 0.01;
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
