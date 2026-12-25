import * as THREE from 'three';
import flashFragmentShader from '../../../Shaders/Archery/blastGlow.frag';
import flashVertexShader from '../../../Shaders/Archery/blastGlow.vert';

interface Flash {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  active: boolean;
  elapsed: number;
}

export default class ImpactFlashes {
  private static readonly DURATION = 0.13;
  private static readonly OPACITY = 0.9;
  private static readonly SPLITS = 12;
  private static readonly ORDER = 998;

  private readonly quad: THREE.PlaneGeometry; // split up so its depth can bend along the ground
  private readonly flashes: Flash[];

  public constructor(root: THREE.Object3D, count: number, color: number) {
    const { SPLITS } = ImpactFlashes;
    this.quad = new THREE.PlaneGeometry(1, 1, SPLITS, SPLITS);
    this.flashes = [];
    for (let i = 0; i < count; i++) this.flashes.push(this.create(root, color));
  }

  public spawn(
    point: THREE.Vector3,
    normal: THREE.Vector3,
    size: number,
  ): void {
    let flash = this.flashes.find((candidate) => !candidate.active);
    flash ??= this.flashes.reduce((oldest, candidate) =>
      candidate.elapsed > oldest.elapsed ? candidate : oldest,
    );
    flash.active = true;
    flash.elapsed = 0;
    const { mesh } = flash;
    const { uniforms } = mesh.material;
    mesh.position.copy(point);
    (uniforms.uPlanePosition?.value as THREE.Vector3).copy(point);
    (uniforms.uPlaneNormal?.value as THREE.Vector3).copy(normal).normalize();
    ImpactFlashes.set(mesh, 'uSize', size);
    ImpactFlashes.set(mesh, 'uOpacity', ImpactFlashes.OPACITY);
    mesh.visible = true;
  }

  public clear(): void {
    for (const flash of this.flashes) {
      flash.active = false;
      flash.mesh.visible = false;
    }
  }

  public update(delta: number): void {
    for (const flash of this.flashes) {
      if (!flash.active) continue;
      flash.elapsed += delta;
      const left = 1 - flash.elapsed / ImpactFlashes.DURATION;
      if (left <= 0) {
        flash.active = false;
        flash.mesh.visible = false;
        continue;
      }
      ImpactFlashes.set(flash.mesh, 'uOpacity', ImpactFlashes.OPACITY * left);
    }
  }

  public destroy(): void {
    for (const { mesh } of this.flashes) {
      mesh.material.dispose();
      mesh.removeFromParent();
    }
    this.quad.dispose();
  }

  private create(root: THREE.Object3D, color: number): Flash {
    const mesh = new THREE.Mesh(
      this.quad,
      new THREE.ShaderMaterial({
        uniforms: {
          uOpacity: { value: 0 },
          uBody: { value: new THREE.Color(color) },
          uSize: { value: 1 },
          uPlanePosition: { value: new THREE.Vector3() },
          uPlaneNormal: { value: new THREE.Vector3(0, 1, 0) },
        },
        vertexShader: flashVertexShader,
        fragmentShader: flashFragmentShader,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = ImpactFlashes.ORDER;
    root.add(mesh);
    return { mesh, active: false, elapsed: 0 };
  }

  private static set(mesh: Flash['mesh'], name: string, value: number): void {
    const uniform = mesh.material.uniforms[name];
    if (uniform) uniform.value = value;
  }
}
