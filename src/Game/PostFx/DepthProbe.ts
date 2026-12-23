import { Pass } from 'postprocessing';
import * as THREE from 'three';
import fragmentShader from '../../Shaders/PostFx/depthProbe.frag';
import type { ProbeAnswer } from '../../Types/postFx';

export default class DepthProbe extends Pass {
  private static readonly VERTEX =
    'void main() { gl_Position = vec4(position.xy, 1.0, 1.0); }';
  private static readonly CHANNELS = 4;

  private readonly material: THREE.ShaderMaterial;
  private readonly depth: THREE.IUniform<THREE.Texture | null>;
  private readonly target: THREE.WebGLRenderTarget; // one pixel per point
  private readonly pixels: Uint8Array;
  private readonly inView: boolean[];
  private answer: ProbeAnswer | null;

  public readonly points: readonly THREE.Vector3[];

  public constructor(count: number) {
    super('DepthProbe');
    this.points = Array.from({ length: count }, () => new THREE.Vector3());
    this.depth = { value: null };
    this.material = new THREE.ShaderMaterial({
      defines: { POINT_COUNT: count },
      uniforms: { uDepth: this.depth, uPoints: { value: this.points } },
      vertexShader: DepthProbe.VERTEX,
      fragmentShader,
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    this.target = new THREE.WebGLRenderTarget(count, 1, { depthBuffer: false });
    this.pixels = new Uint8Array(count * DepthProbe.CHANNELS);
    this.inView = [];
    this.answer = null;
    this.fullscreenMaterial = this.material;
    this.needsSwap = false;
    this.needsDepthTexture = true;
    this.enabled = false;
  }

  public ask(
    write: (points: readonly THREE.Vector3[]) => void,
    answer: ProbeAnswer,
  ): void {
    write(this.points);
    this.answer = answer;
    this.enabled = true;
  }

  public override setDepthTexture(depth: THREE.Texture | null): void {
    this.depth.value = depth;
  }

  public override render(renderer: THREE.WebGLRenderer): void {
    const { answer, target, pixels } = this;
    this.enabled = false;
    this.answer = null;
    if (!answer) return;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, this.camera);
    renderer
      .readRenderTargetPixelsAsync(target, 0, 0, target.width, 1, pixels)
      .then(() => {
        for (let index = 0; index < target.width; index++)
          this.inView[index] = (pixels[index * DepthProbe.CHANNELS] ?? 0) > 0;
        answer(this.inView);
      })
      .catch(() => {
        answer([]);
      });
  }

  public override dispose(): void {
    this.material.dispose();
    this.target.dispose();
    super.dispose();
  }
}
