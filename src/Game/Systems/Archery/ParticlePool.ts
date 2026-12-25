import * as THREE from 'three';

export default class ParticlePool {
  private static readonly UNBORN = -1e9; // s, slots born here read as dead in the shader

  private static readonly SIZE = 0.26; // what one unit of particle size measures

  private readonly parent: THREE.Object3D;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly points: THREE.Points;
  private readonly viewport: THREE.Vector4;
  private readonly arrays: Map<string, Float32Array>;
  private readonly max: number;
  private cursor: number;
  private expiry: number;

  public constructor(
    parent: THREE.Object3D,
    max: number,
    material: THREE.ShaderMaterial,
    attributes: Readonly<Record<string, number>>,
    renderOrder = 998,
  ) {
    this.parent = parent;
    this.max = max;
    this.cursor = 0;
    this.expiry = ParticlePool.UNBORN;
    this.material = material;
    this.geometry = new THREE.BufferGeometry();
    this.viewport = new THREE.Vector4();
    this.arrays = new Map();

    const sizes = {
      position: 3,
      aVelocity: 3,
      aBirth: 1,
      aLife: 1,
      aSize: 1,
      ...attributes,
    };
    for (const [name, itemSize] of Object.entries(sizes)) {
      const array = new Float32Array(max * itemSize);
      this.arrays.set(name, array);
      this.geometry.setAttribute(
        name,
        new THREE.BufferAttribute(array, itemSize),
      );
    }
    this.array('aBirth').fill(ParticlePool.UNBORN);
    this.array('aLife').fill(1);

    this.points = new THREE.Points(this.geometry, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = renderOrder;
    this.points.visible = false;
    this.points.onBeforeRender = this.fitScreen;
    parent.add(this.points);
  }

  public array(name: string): Float32Array {
    const array = this.arrays.get(name);
    if (!array) throw new Error(`Particle attribute "${name}" is missing`);
    return array;
  }

  public next(): number {
    const index = this.cursor;
    this.cursor = (index + 1) % this.max;
    return index;
  }

  public flush(): void {
    const births = this.array('aBirth');
    const lives = this.array('aLife');
    this.expiry = ParticlePool.UNBORN;
    for (let i = 0; i < this.max; i++) {
      this.expiry = Math.max(this.expiry, (births[i] ?? 0) + (lives[i] ?? 0));
    }
    for (const attribute of Object.values(this.geometry.attributes)) {
      attribute.needsUpdate = true;
    }
  }

  public clear(): void {
    this.array('aBirth').fill(ParticlePool.UNBORN);
    this.flush();
  }

  public setTime(time: number): void {
    const uniform = this.material.uniforms.uTime;
    if (uniform) uniform.value = time;
    this.points.visible = time < this.expiry;
  }

  public destroy(): void {
    this.parent.remove(this.points);
    this.geometry.dispose();
    this.material.dispose();
  }

  private readonly fitScreen = (
    ...[renderer, , camera]: Parameters<THREE.Object3D['onBeforeRender']>
  ): void => {
    const uniform = this.material.uniforms.uPointScale;
    if (!uniform) return;
    const height = renderer.getCurrentViewport(this.viewport).w;
    const zoom = camera.projectionMatrix.elements[5];
    uniform.value = height * 0.5 * zoom * ParticlePool.SIZE;
    this.material.uniformsNeedUpdate = true;
  };
}
