import * as THREE from 'three';
import bladePassFragment from '../../../Shaders/Grass/bladePass.frag';
import bladePassVertex from '../../../Shaders/Grass/bladePass.vert';
import field from '../../../Shaders/Grass/field.glsl';
import lodZero from '../../../Shaders/Grass/lodZero.glsl';
import type {
  GrassBladeInputs,
  GrassChunk,
  GrassUniforms,
} from '../../../Types/grass';

export default class GrassBladePass {
  private static readonly TARGET_COUNT = 4;
  private static readonly QUAD_CORNERS = 4;
  private static readonly QUAD_INDICES = 6;

  private readonly target: THREE.WebGLRenderTarget;
  private readonly centers: THREE.DataTexture;
  private readonly heights: THREE.DataTexture;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly quadOf: Map<GrassChunk, number>;
  private readonly savedViewport: THREE.Vector4;
  private readonly savedScissor: THREE.Vector4;

  public readonly outputs: readonly THREE.Texture[];

  public constructor(
    inputs: GrassBladeInputs,
    bladesPerAxis: number,
    chunks: readonly GrassChunk[],
    uniforms: GrassUniforms,
  ) {
    this.target = new THREE.WebGLRenderTarget(bladesPerAxis, bladesPerAxis, {
      count: GrassBladePass.TARGET_COUNT,
      type: THREE.FloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
      depthBuffer: false,
    });
    this.outputs = this.target.textures;
    this.centers = GrassBladePass.createInput(
      inputs.centers,
      bladesPerAxis,
      THREE.RGBAFormat,
    );
    this.heights = GrassBladePass.createInput(
      inputs.heights,
      bladesPerAxis,
      THREE.RedFormat,
    );
    this.quadOf = new Map(chunks.map((chunk, i) => [chunk, i]));
    this.geometry = GrassBladePass.createGeometry(chunks, bladesPerAxis);
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        ...uniforms,
        uBladeInA: { value: this.centers },
        uBladeInB: { value: this.heights },
      },
      vertexShader: bladePassVertex,
      fragmentShader: `${lodZero}\n${field}\n${bladePassFragment}`,
      defines: { USE_SNOW: '' },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const quad = new THREE.Mesh(this.geometry, this.material);
    quad.frustumCulled = false;
    this.scene = new THREE.Scene();
    this.scene.name = 'Grass';
    this.scene.add(quad);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.savedViewport = new THREE.Vector4();
    this.savedScissor = new THREE.Vector4();
  }

  public render(
    renderer: THREE.WebGLRenderer,
    visible: readonly GrassChunk[],
  ): void {
    if (visible.length === 0) return;
    this.writeQuads(visible);

    const target = renderer.getRenderTarget();
    const viewport = renderer.getViewport(this.savedViewport);
    const scissor = renderer.getScissor(this.savedScissor);
    const scissorTest = renderer.getScissorTest();
    const autoClear = renderer.autoClear;
    try {
      renderer.autoClear = false;
      renderer.setRenderTarget(this.target);
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(target);
      renderer.setViewport(viewport);
      renderer.setScissor(scissor);
      renderer.setScissorTest(scissorTest);
      renderer.autoClear = autoClear;
    }
  }

  public destroy(): void {
    this.target.dispose();
    this.centers.dispose();
    this.heights.dispose();
    this.geometry.dispose();
    this.material.dispose();
  }

  private writeQuads(visible: readonly GrassChunk[]): void {
    const index = this.geometry.getIndex();
    if (!index) return;
    const array = index.array;
    for (let i = 0; i < visible.length; i++) {
      const chunk = visible[i];
      if (!chunk) continue;
      const corner =
        (this.quadOf.get(chunk) ?? 0) * GrassBladePass.QUAD_CORNERS;
      const offset = i * GrassBladePass.QUAD_INDICES;
      array[offset] = corner;
      array[offset + 1] = corner + 1;
      array[offset + 2] = corner + 2;
      array[offset + 3] = corner + 2;
      array[offset + 4] = corner + 1;
      array[offset + 5] = corner + 3;
    }
    index.needsUpdate = true;
    this.geometry.setDrawRange(0, visible.length * GrassBladePass.QUAD_INDICES);
  }

  private static createInput(
    data: Float32Array,
    size: number,
    format: THREE.PixelFormat,
  ): THREE.DataTexture {
    const texture = new THREE.DataTexture(
      data,
      size,
      size,
      format,
      THREE.FloatType,
    );
    texture.needsUpdate = true;
    return texture;
  }

  private static createGeometry(
    chunks: readonly GrassChunk[],
    bladesPerAxis: number,
  ): THREE.BufferGeometry {
    const toClip = (cell: number): number => (cell / bladesPerAxis) * 2 - 1;
    const positions = new Float32Array(
      chunks.length * GrassBladePass.QUAD_CORNERS * 3,
    );
    chunks.forEach(({ cells }, i) => {
      const x0 = toClip(cells.x0);
      const x1 = toClip(cells.x1);
      const y0 = toClip(cells.z0);
      const y1 = toClip(cells.z1);
      positions.set(
        [x0, y0, 0, x1, y0, 0, x0, y1, 0, x1, y1, 0],
        i * GrassBladePass.QUAD_CORNERS * 3,
      );
    });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const index = new THREE.BufferAttribute(
      new Uint16Array(chunks.length * GrassBladePass.QUAD_INDICES),
      1,
    );
    index.setUsage(THREE.DynamicDrawUsage);
    geometry.setIndex(index);
    geometry.setDrawRange(0, 0);
    return geometry;
  }
}
