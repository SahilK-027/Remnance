import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { COOKING } from '../../../Config/inventory';
import inkBegin from '../../../Shaders/Patches/FoodInk/begin.glsl';
import inkVertexPars from '../../../Shaders/Patches/FoodInk/vertexPars.glsl';
import type {
  FoodCategory,
  FoodInk,
  FoodVessel,
} from '../../../Types/inventory';
import { extendShader } from '../../Utils/shaderPatch';

export default class FoodModels {
  private static readonly PUSH_ATTRIBUTE = '_inkpush'; // glTF custom attribute as GLTFLoader names it
  private static readonly FIT_SIZE = 2.6; // bounding diagonal every food and dish is scaled to
  private static readonly FILL_LIGHTEN = 0.5; // fill colour mixed toward cream so toppings pop
  private static readonly FILL_CREAM = new THREE.Color('#f6e2b0');
  private static readonly DISH_POSE = { pose: 0.3, tilt: 0.62 };

  private readonly items: Map<string, THREE.Object3D>; // food id or vessel_<kind> → prepared source, cloned per use
  private readonly inks: Map<string, THREE.MeshBasicMaterial>; // colour, scale and push mode → shared outline
  private readonly toons: Map<string, THREE.MeshToonMaterial>;
  private readonly fitted: Map<string, THREE.Object3D>; // food id → source scaled to FIT_SIZE
  private readonly ramp: THREE.Texture; // three-step toon light ramp

  public constructor(
    foods: GLTF,
    pot: GLTF,
    ramp: THREE.Texture,
    extras: readonly GLTF[] = [], // foods kept in their own small files
  ) {
    this.items = new Map();
    this.inks = new Map();
    this.toons = new Map();
    this.fitted = new Map();
    this.ramp = ramp;
    this.setRamp();
    for (const item of [
      ...foods.scene.children,
      ...pot.scene.children,
      ...extras.flatMap((extra) => extra.scene.children),
    ]) {
      this.prepare(item);
      this.items.set(item.name, item);
    }
  }

  public has(id: string): boolean {
    return this.items.has(id);
  }

  public food(id: string): THREE.Object3D {
    return this.clone(id);
  }

  public vessel(kind: FoodVessel): THREE.Object3D {
    return this.clone(`vessel_${kind}`);
  }

  public pot(): THREE.Object3D {
    return this.clone('cook_pot');
  }

  public fittedFood(id: string): THREE.Object3D {
    let fitted = this.fitted.get(id);
    if (!fitted) {
      fitted = FoodModels.fit(this.clone(id), FoodModels.FIT_SIZE);
      this.fitted.set(id, fitted);
    }
    const copy = fitted.clone();
    copy.userData = {};
    return copy;
  }

  public dish(
    vessel: FoodVessel,
    keys: readonly string[],
    categoryOf: (id: string) => FoodCategory,
  ): THREE.Object3D {
    const dish = this.vessel(vessel);
    const fill = new THREE.Color(0, 0, 0);
    for (const key of keys) {
      fill.add(
        new THREE.Color(COOKING.categoryFills[categoryOf(key)]).multiplyScalar(
          1 / keys.length,
        ),
      );
    }
    fill.lerp(FoodModels.FILL_CREAM, FoodModels.FILL_LIGHTEN);
    dish.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name === 'fill') {
        child.material = new THREE.MeshBasicMaterial({ color: fill });
        child.userData.ownMaterial = true;
      }
    });
    const unique = [...new Set(keys)];
    switch (vessel) {
      case 'bowl':
      case 'cup': {
        const size = vessel === 'cup' ? 0.7 : 1;
        this.scatter(
          dish,
          unique.slice(0, 5),
          0.5,
          0.42 * size,
          vessel === 'cup' ? 0.24 : 0.36,
        );
        break;
      }
      case 'plate':
        this.scatter(dish, unique.slice(0, 5), 0.2, 0.45, 0.38);
        break;
      case 'skewer':
        this.thread(dish, keys);
        break;
      case 'pie':
        this.scatter(dish, unique.slice(0, 1), 0.48, 0, 0.24);
        break;
    }
    const fitted = FoodModels.fit(dish, FoodModels.FIT_SIZE);
    fitted.userData = { ...FoodModels.DISH_POSE };
    return fitted;
  }

  public static disposeOwn(root: THREE.Object3D): void {
    root.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        child.userData.ownMaterial === true &&
        child.material instanceof THREE.Material
      ) {
        child.material.dispose();
      }
    });
  }

  public destroy(): void {
    for (const item of this.items.values()) {
      for (const mesh of FoodModels.meshesOf(item)) {
        mesh.geometry.dispose();
        if (!Array.isArray(mesh.material)) mesh.material.dispose();
      }
    }
    for (const material of this.inks.values()) material.dispose();
    for (const material of this.toons.values()) material.dispose();
    this.items.clear();
  }

  private setRamp(): void {
    this.ramp.magFilter = THREE.NearestFilter;
    this.ramp.minFilter = THREE.NearestFilter;
    this.ramp.generateMipmaps = false;
    this.ramp.colorSpace = THREE.NoColorSpace;
    this.ramp.needsUpdate = true;
  }

  private clone(id: string): THREE.Object3D {
    const item = this.items.get(id);
    if (!item) throw new Error(`No food model ${id}`);
    return item.clone();
  }

  private topping(id: string, scale: number): THREE.Object3D {
    const topping = this.fittedFood(id);
    topping.scale.multiplyScalar(scale);
    return topping;
  }

  private scatter(
    dish: THREE.Object3D,
    list: readonly string[],
    height: number,
    radius: number,
    scale: number,
  ): void {
    const hasCentre = list.length > 3;
    const ringCount = hasCentre ? list.length - 1 : list.length;
    list.forEach((id, i) => {
      const topping = this.topping(id, scale);
      const isMiddle = list.length === 1 || (hasCentre && i === 0);
      const angle = ((hasCentre ? i - 1 : i) / ringCount) * Math.PI * 2 + 0.5;
      topping.position.set(
        isMiddle ? 0 : Math.cos(angle) * radius,
        height + (isMiddle ? scale * 0.25 : 0),
        isMiddle ? 0 : Math.sin(angle) * radius,
      );
      topping.rotation.set(0.25, i * 1.9, 0.1);
      dish.add(topping);
    });
  }

  private thread(dish: THREE.Object3D, keys: readonly string[]): void {
    const rows = [-0.22, 0.22];
    rows.forEach((z, row) => {
      const own: string[] = [];
      for (let i = row; i < keys.length; i += 2) {
        const key = keys[i];
        if (key) own.push(key);
      }
      if (keys.length <= 2) own.splice(0, own.length, ...keys);
      const list = (own.length ? own : keys).slice(0, 3);
      list.forEach((id, i) => {
        const topping = this.topping(id, 0.26);
        topping.position.set((i - (list.length - 1) / 2) * 0.5, 0.32, z);
        topping.rotation.set(0.3, i * 1.4 + row, 0);
        dish.add(topping);
      });
    });
  }

  private prepare(item: THREE.Object3D): void {
    for (const mesh of FoodModels.meshesOf(item)) {
      const geometry = mesh.geometry;
      const hasPush = geometry.hasAttribute(FoodModels.PUSH_ATTRIBUTE);
      if (hasPush) {
        geometry.setAttribute(
          'inkPush',
          geometry.getAttribute(FoodModels.PUSH_ATTRIBUTE),
        );
        geometry.deleteAttribute(FoodModels.PUSH_ATTRIBUTE);
      }
      if (
        mesh.userData.material === 'MeshToonMaterial' &&
        mesh.material instanceof THREE.MeshStandardMaterial
      ) {
        mesh.material = this.toon(mesh.material);
      }
      if (mesh.material instanceof THREE.Material && mesh.material.transparent)
        mesh.material.depthWrite = false;
      const ink = mesh.userData.ink as FoodInk | undefined;
      if (!ink) continue;
      const hull = new THREE.Mesh(geometry, this.ink(ink, hasPush));
      hull.position.copy(mesh.position);
      hull.quaternion.copy(mesh.quaternion);
      hull.scale.copy(mesh.scale);
      mesh.parent?.add(hull);
    }
  }

  private toon(source: THREE.MeshStandardMaterial): THREE.MeshToonMaterial {
    const key = source.color.getHexString();
    let material = this.toons.get(key);
    if (!material) {
      material = new THREE.MeshToonMaterial({
        color: source.color,
        gradientMap: this.ramp,
      });
      this.toons.set(key, material);
    }
    source.dispose();
    return material;
  }

  private ink(ink: FoodInk, hasPush: boolean): THREE.MeshBasicMaterial {
    const key = `${ink.color}|${String(ink.scale)}|${String(hasPush)}`;
    const cached = this.inks.get(key);
    if (cached) return cached;
    const material = new THREE.MeshBasicMaterial({
      color: ink.color,
      side: THREE.BackSide,
    });
    if (hasPush) material.defines = { INK_PUSH: '' };
    const scale = { value: ink.scale };
    extendShader(material, `food-ink-${String(hasPush)}`, (shader) => {
      shader.uniforms.uInkScale = scale;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${inkVertexPars}`)
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${inkBegin}`,
        );
    });
    this.inks.set(key, material);
    return material;
  }

  private static fit(model: THREE.Object3D, size: number): THREE.Object3D {
    const box = new THREE.Box3().setFromObject(model);
    const fitMul =
      typeof model.userData.fitMul === 'number' ? model.userData.fitMul : 1;
    const diagonal = box.getSize(new THREE.Vector3()).length();
    const pivot = new THREE.Group();
    model.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-1));
    pivot.add(model);
    pivot.scale.setScalar(diagonal > 1e-6 ? (size * fitMul) / diagonal : 1);
    pivot.userData = model.userData;
    return pivot;
  }

  private static meshesOf(item: THREE.Object3D): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    item.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    return meshes;
  }
}
