import * as THREE from 'three';
import { WIND_LINES } from '../../../Config/windLines';
import fragmentShader from '../../../Shaders/WindLines/ribbon.frag';
import vertexShader from '../../../Shaders/WindLines/ribbon.vert';

export default class WindLine {
  public static readonly POINTS = 120; // along the path

  private readonly positions: Float32Array;
  private readonly tangents: Float32Array;

  public readonly uniforms: Record<string, THREE.IUniform>;
  public readonly material: THREE.ShaderMaterial;
  public readonly mesh: THREE.Mesh;
  public available: boolean;
  public elapsed: number; // s, negative while waiting for its turn in the braid
  public duration: number; // s

  public constructor() {
    const points = WindLine.POINTS;
    const geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(points * 2 * 3);
    this.tangents = new Float32Array(points * 2 * 3);
    const ratio = new Float32Array(points * 2);
    const side = new Float32Array(points * 2);
    const index: number[] = [];
    for (let i = 0; i < points; i++) {
      ratio[i * 2] = ratio[i * 2 + 1] = i / (points - 1);
      side[i * 2] = -0.5;
      side[i * 2 + 1] = 0.5;
      if (i < points - 1) {
        const base = i * 2;
        index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.positions, 3),
    );
    geometry.setAttribute(
      'aTangent',
      new THREE.BufferAttribute(this.tangents, 3),
    );
    geometry.setAttribute('ratio', new THREE.BufferAttribute(ratio, 1));
    geometry.setAttribute('side', new THREE.BufferAttribute(side, 1));
    geometry.setIndex(index);

    this.uniforms = {
      uThickness: { value: WIND_LINES.thickness },
      uProgress: { value: 0 },
      uTail: { value: WIND_LINES.tail },
      uTwist: { value: 9 },
      uPhase: { value: 0 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0x9fb0b8) },
      uOpacity: { value: WIND_LINES.opacity },
      uAirScale: { value: 1 },
      uEnvMix: { value: WIND_LINES.envMix },
    };
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      fog: true,
      defines: { FOG_PER_VERTEX: '' },
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]),
      vertexShader,
      fragmentShader,
    });
    Object.assign(this.material.uniforms, this.uniforms);

    this.mesh = new THREE.Mesh(geometry, this.material);
    this.mesh.renderOrder = 999;
    this.mesh.onAfterRender = (): void => {
      this.mesh.onAfterRender = (): void => undefined;
      if (this.available) this.mesh.visible = false;
    };
    this.available = true;
    this.elapsed = 0;
    this.duration = 0;
  }

  public setPath(points: Float32Array, random: () => number): void {
    const count = WindLine.POINTS;
    for (let i = 0; i < count; i++) {
      const before = Math.max(0, i - 1) * 3;
      const after = Math.min(count - 1, i + 1) * 3;
      const tangentX = (points[after] ?? 0) - (points[before] ?? 0);
      const tangentY = (points[after + 1] ?? 0) - (points[before + 1] ?? 0);
      const tangentZ = (points[after + 2] ?? 0) - (points[before + 2] ?? 0);
      for (let edge = 0; edge < 2; edge++) {
        const offset = (i * 2 + edge) * 3;
        this.positions[offset] = points[i * 3] ?? 0;
        this.positions[offset + 1] = points[i * 3 + 1] ?? 0;
        this.positions[offset + 2] = points[i * 3 + 2] ?? 0;
        this.tangents[offset] = tangentX;
        this.tangents[offset + 1] = tangentY;
        this.tangents[offset + 2] = tangentZ;
      }
    }
    const geometry = this.mesh.geometry;
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('aTangent').needsUpdate = true;
    geometry.computeBoundingSphere();
    this.set('uPhase', random() * Math.PI * 2);
    this.set('uTwist', 7 + random() * 6);
  }

  public set(name: string, value: number): void {
    const uniform = this.uniforms[name];
    if (uniform) uniform.value = value;
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.removeFromParent();
  }
}
