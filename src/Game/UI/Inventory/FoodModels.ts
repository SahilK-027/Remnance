import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { COOKING } from '../../../Config/inventory';
import type { FoodCategory, FoodVessel } from '../../../Types/inventory';

export default class FoodModels {
  private static readonly FIT_SIZE = 2.6; // bounding diagonal every food and dish is scaled to
  private static readonly FILL_BLEND = 0.62; // fill colour mixed toward the golden broth so toppings pop
  private static readonly FILL_BROTH = new THREE.Color('#f3ac42');
  private static readonly DISH_POSE = { pose: 0.3, tilt: 0.62 };

  private readonly items: Map<string, THREE.Object3D>; // food id or vessel_<kind> → prepared source, cloned per use
  private readonly matte: Map<string, THREE.MeshLambertMaterial>; // source material uuid → its Lambert version
  private readonly fitted: Map<string, THREE.Object3D>; // food id → source scaled to FIT_SIZE

  public constructor(
    foods: GLTF,
    pot: GLTF,
    extras: readonly GLTF[] = [], // foods kept in their own small files
  ) {
    this.items = new Map();
    this.matte = new Map();
    this.fitted = new Map();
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
    fill.lerp(FoodModels.FILL_BROTH, FoodModels.FILL_BLEND);
    dish.traverse((child) => {
      if (child instanceof THREE.Mesh && child.name === 'fill') {
        child.material = new THREE.MeshLambertMaterial({ color: fill });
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

  public samples(): THREE.Object3D[] {
    const ids = [...this.items.keys()];
    const isVessel = (id: string): boolean => id.startsWith('vessel_');
    const foods = ids.filter((id) => !isVessel(id) && id !== 'cook_pot');
    const vessels = ids
      .filter(isVessel)
      .map((id) => id.slice('vessel_'.length) as FoodVessel);
    return [
      ...foods.map((id) => this.fittedFood(id)),
      ...vessels.map((kind) =>
        this.dish(kind, foods.slice(0, 1), () => 'meat'),
      ),
    ];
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
    this.items.clear();
    this.matte.clear();
    this.fitted.clear();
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
      if (
        mesh.userData.material === 'MeshLambertMaterial' &&
        mesh.material instanceof THREE.MeshStandardMaterial
      ) {
        mesh.material = this.lambert(mesh.material);
      }
      if (mesh.material instanceof THREE.Material && mesh.material.transparent)
        mesh.material.depthWrite = false;
    }
  }

  private lambert(
    source: THREE.MeshStandardMaterial,
  ): THREE.MeshLambertMaterial {
    let material = this.matte.get(source.uuid);
    if (!material) {
      material = new THREE.MeshLambertMaterial({
        color: source.color,
        map: source.map,
        side: source.side,
        transparent: source.transparent,
        opacity: source.opacity,
        vertexColors: source.vertexColors,
      });
      this.matte.set(source.uuid, material);
      source.dispose();
    }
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
