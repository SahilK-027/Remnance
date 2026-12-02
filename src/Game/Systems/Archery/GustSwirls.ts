import * as THREE from 'three';
import gustFragmentShader from '../../../Shaders/Archery/gust.frag';
import gustVertexShader from '../../../Shaders/Archery/gust.vert';

interface Gust {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active: boolean;
  elapsed: number; // s
  duration: number; // s
}

export default class GustSwirls {
  private readonly root: THREE.Object3D;
  private readonly quad: THREE.PlaneGeometry;
  private readonly gusts: Gust[];

  public constructor(root: THREE.Object3D, count: number) {
    this.root = root;
    this.quad = new THREE.PlaneGeometry(1, 1);
    this.gusts = [];
    for (let i = 0; i < count; i++) this.gusts.push(this.createGust());
  }

  public spawn(
    point: THREE.Vector3,
    size: number,
    duration: number,
    opacity: number,
    color: number,
  ): void {
    let gust = this.gusts.find((candidate) => !candidate.active);
    gust ??= this.gusts.reduce((most, candidate) =>
      most.elapsed / most.duration > candidate.elapsed / candidate.duration
        ? most
        : candidate,
    );
    gust.active = true;
    gust.elapsed = 0;
    gust.duration = duration;
    gust.mesh.position.copy(point);
    const uniforms = gust.mesh.material.uniforms;
    GustSwirls.set(uniforms, 'uProgress', 0);
    GustSwirls.set(uniforms, 'uSize', size);
    GustSwirls.set(uniforms, 'uSpin', Math.random() < 0.5 ? -1 : 1);
    GustSwirls.set(uniforms, 'uSeed', Math.random() * Math.PI * 2);
    GustSwirls.set(uniforms, 'uOpacity', opacity);
    (uniforms.uColor?.value as THREE.Color | undefined)?.set(color);
    gust.mesh.visible = true;
  }

  public clear(): void {
    for (const gust of this.gusts) {
      gust.active = false;
      gust.mesh.visible = false;
    }
  }

  public update(delta: number): void {
    for (const gust of this.gusts) {
      if (!gust.active) continue;
      gust.elapsed += delta;
      const progress = gust.elapsed / gust.duration;
      if (progress >= 1) {
        gust.active = false;
        gust.mesh.visible = false;
        continue;
      }
      GustSwirls.set(gust.mesh.material.uniforms, 'uProgress', progress);
    }
  }

  public destroy(): void {
    for (const gust of this.gusts) {
      gust.mesh.material.dispose();
      gust.mesh.removeFromParent();
    }
    this.quad.dispose();
  }

  private createGust(): Gust {
    const mesh = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 1 },
          uSize: { value: 1 },
          uSpin: { value: 1 },
          uSeed: { value: 0 },
          uOpacity: { value: 1 },
          uColor: { value: new THREE.Color(0xeef6f8) },
        },
        vertexShader: gustVertexShader,
        fragmentShader: gustFragmentShader,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 998;
    this.root.add(mesh);
    return { mesh, active: false, elapsed: 0, duration: 1 };
  }

  private static set(
    uniforms: Record<string, THREE.IUniform>,
    name: string,
    value: number,
  ): void {
    const uniform = uniforms[name];
    if (uniform) uniform.value = value;
  }
}
