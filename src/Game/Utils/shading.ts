import * as THREE from 'three';

export type Shading = 'lambert' | 'phong' | 'standard';

type LitMaterial =
  | THREE.MeshLambertMaterial
  | THREE.MeshPhongMaterial
  | THREE.MeshStandardMaterial;

export const SHADINGS: readonly Shading[] = ['lambert', 'phong', 'standard'];

const SHADER_DEFINES = new Set(['STANDARD', 'PHYSICAL']); // set by three per material type, not copied

function isLit(material: THREE.Material): material is LitMaterial {
  return (
    material instanceof THREE.MeshLambertMaterial ||
    material instanceof THREE.MeshPhongMaterial ||
    material instanceof THREE.MeshStandardMaterial
  );
}

function createLit(shading: Shading): LitMaterial {
  if (shading === 'lambert') return new THREE.MeshLambertMaterial();
  if (shading === 'phong') return new THREE.MeshPhongMaterial();
  return new THREE.MeshStandardMaterial();
}

function kindOf(material: LitMaterial): Shading {
  if (material instanceof THREE.MeshLambertMaterial) return 'lambert';
  if (material instanceof THREE.MeshPhongMaterial) return 'phong';
  return 'standard';
}

function convert(source: LitMaterial, shading: Shading): LitMaterial {
  const material = createLit(shading);
  material.name = source.name;
  material.color.copy(source.color);
  material.emissive.copy(source.emissive);
  material.emissiveIntensity = source.emissiveIntensity;
  material.emissiveMap = source.emissiveMap;
  material.map = source.map;
  material.normalMap = source.normalMap;
  material.vertexColors = source.vertexColors;
  material.side = source.side;
  material.transparent = source.transparent;
  material.opacity = source.opacity;
  material.alphaTest = source.alphaTest;
  material.depthWrite = source.depthWrite;
  material.flatShading = source.flatShading;
  material.fog = source.fog;
  for (const [name, value] of Object.entries(source.defines ?? {})) {
    if (!SHADER_DEFINES.has(name))
      material.defines = { ...material.defines, [name]: value };
  }
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
  };
  material.customProgramCacheKey = () =>
    `${source.customProgramCacheKey()}_${shading}`;
  if (
    material instanceof THREE.MeshStandardMaterial &&
    source instanceof THREE.MeshStandardMaterial
  ) {
    material.roughness = source.roughness;
    material.metalness = source.metalness;
    material.roughnessMap = source.roughnessMap;
    material.metalnessMap = source.metalnessMap;
  }
  return material;
}

export class ShadingSwap {
  private readonly originals: Map<
    THREE.Mesh,
    THREE.Material | THREE.Material[]
  >;
  private readonly converted: Map<LitMaterial, Map<Shading, LitMaterial>>;

  public readonly initial: Shading; // kind of the first lit material found

  public constructor(roots: THREE.Object3D | readonly THREE.Object3D[]) {
    this.originals = new Map();
    this.converted = new Map();
    const list: readonly THREE.Object3D[] =
      roots instanceof THREE.Object3D ? [roots] : roots;
    for (const root of list) {
      root.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const mesh = child as THREE.Mesh;
          this.originals.set(mesh, mesh.material);
        }
      });
    }
    const lit = [...this.originals.values()].flat().find(isLit);
    this.initial = lit ? kindOf(lit) : 'lambert';
  }

  public apply(shading: Shading): void {
    for (const [mesh, original] of this.originals) {
      mesh.material = Array.isArray(original)
        ? original.map((material) => this.pick(material, shading))
        : this.pick(original, shading);
    }
  }

  public reset(): void {
    for (const [mesh, original] of this.originals) mesh.material = original;
  }

  public destroy(): void {
    this.reset();
    for (const byShading of this.converted.values()) {
      for (const material of byShading.values()) material.dispose();
    }
    this.converted.clear();
    this.originals.clear();
  }

  private pick(material: THREE.Material, shading: Shading): THREE.Material {
    if (!isLit(material) || kindOf(material) === shading) return material;
    let byShading = this.converted.get(material);
    if (!byShading) {
      byShading = new Map();
      this.converted.set(material, byShading);
    }
    let result = byShading.get(shading);
    if (!result) {
      result = convert(material, shading);
      byShading.set(shading, result);
    }
    return result;
  }
}
