import * as THREE from 'three';

export type Shading = 'lambert' | 'phong' | 'standard';

export type LitMaterial =
  | THREE.MeshLambertMaterial
  | THREE.MeshPhongMaterial
  | THREE.MeshStandardMaterial;

export const SHADINGS: readonly Shading[] = ['lambert', 'phong', 'standard'];

const SHADER_DEFINES = new Set(['STANDARD', 'PHYSICAL']); // set by three per material type, not copied

export function isLit(material: THREE.Material): material is LitMaterial {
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

export function kindOf(material: LitMaterial): Shading {
  if (material instanceof THREE.MeshLambertMaterial) return 'lambert';
  if (material instanceof THREE.MeshPhongMaterial) return 'phong';
  return 'standard';
}

export function convert(source: LitMaterial, shading: Shading): LitMaterial {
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
