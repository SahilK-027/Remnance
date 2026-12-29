import * as THREE from 'three';
import { LAYERS } from '../../Config/layers';
import type { UnseenDrawsSetup } from '../../Types/warmUp';

type Drawable = THREE.Mesh | THREE.Points | THREE.Line | THREE.Sprite;

export default class UnseenDraws {
  private readonly setup: UnseenDrawsSetup;
  private readonly known: WeakSet<THREE.Material>;
  private readonly waiting: (readonly Drawable[])[]; // one list is drawn a frame

  public constructor(setup: UnseenDrawsSetup) {
    this.setup = setup;
    this.known = new WeakSet();
    this.waiting = [];
  }

  public drawAll(): void {
    const kinds = new Map<string, Drawable>();
    this.setup.scene.traverse((object) => {
      if (!UnseenDraws.isDrawable(object)) return;
      const isShown =
        UnseenDraws.isShown(object) && !UnseenDraws.isBare(object);
      const kind = UnseenDraws.kindOf(object);
      if (!isShown && !kinds.has(kind)) kinds.set(kind, object);
    });
    this.draw([...kinds.values()]);
    this.learn();
  }

  public async add(): Promise<void> {
    const { scene, renderer, camera, target } = this.setup;
    const lists = scene.children
      .map((child) => this.findNew(child))
      .filter((list) => list.length > 0);
    this.learn();
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target());
    const compiled = lists
      .flat()
      .map((object) => renderer.compileAsync(object, camera, scene));
    renderer.setRenderTarget(previous);
    await Promise.all(compiled);
    this.waiting.push(...lists);
  }

  public drawNext(): void {
    const next = this.waiting.shift();
    if (next) this.draw(next);
  }

  private static isDrawable(object: THREE.Object3D): object is Drawable {
    return (
      object instanceof THREE.Mesh ||
      object instanceof THREE.Points ||
      object instanceof THREE.Line ||
      object instanceof THREE.Sprite
    );
  }

  private static materialsOf({
    material,
  }: Drawable): readonly THREE.Material[] {
    return Array.isArray(material) ? material : [material];
  }

  private static kindOf(object: Drawable): string {
    const materials = UnseenDraws.materialsOf(object).map(({ uuid }) => uuid);
    return [...materials, object.type, object.castShadow].join();
  }

  private static isShown(object: THREE.Object3D): boolean {
    let node: THREE.Object3D | null = object;
    while (node?.visible) node = node.parent;
    return node === null;
  }

  private static isBare(object: Drawable): boolean {
    if (object instanceof THREE.InstancedMesh) return object.count === 0;
    const { geometry } = object;
    return (
      geometry instanceof THREE.InstancedBufferGeometry &&
      geometry.instanceCount === 0
    );
  }

  private static fill(object: Drawable): (() => void) | null {
    if (!UnseenDraws.isBare(object)) return null;
    if (object instanceof THREE.InstancedMesh) {
      object.count = Math.min(1, object.instanceMatrix.count);
      return () => {
        object.count = 0;
      };
    }
    const { geometry } = object;
    if (!(geometry instanceof THREE.InstancedBufferGeometry)) return null;
    geometry.instanceCount = 1;
    return () => {
      geometry.instanceCount = 0;
    };
  }

  private static reveal(object: Drawable): readonly (() => void)[] {
    const { frustumCulled } = object;
    const undo = [
      (): void => {
        object.frustumCulled = frustumCulled;
        object.layers.disable(LAYERS.warmUp);
      },
    ];
    object.frustumCulled = false;
    object.layers.enable(LAYERS.warmUp);
    const empty = UnseenDraws.fill(object);
    if (empty) undo.push(empty);
    let node: THREE.Object3D | null = object;
    while (node) {
      const hidden = node;
      if (!hidden.visible) {
        hidden.visible = true;
        undo.push(() => {
          hidden.visible = false;
        });
      }
      node = node.parent;
    }
    return undo;
  }

  private learn(): void {
    this.setup.scene.traverse((object) => {
      if (!UnseenDraws.isDrawable(object)) return;
      for (const material of UnseenDraws.materialsOf(object))
        this.known.add(material);
    });
  }

  private findNew(root: THREE.Object3D): readonly Drawable[] {
    const found: Drawable[] = [];
    root.traverse((object) => {
      if (!UnseenDraws.isDrawable(object)) return;
      const materials = UnseenDraws.materialsOf(object);
      if (materials.some((material) => !this.known.has(material)))
        found.push(object);
    });
    return found;
  }

  private draw(objects: readonly Drawable[]): void {
    const { renderer, scene, camera, target } = this.setup;
    const undo = objects.flatMap((object) => UnseenDraws.reveal(object));
    scene.traverse((object) => {
      if (object instanceof THREE.Light) object.layers.enable(LAYERS.warmUp);
    });
    const { mask } = camera.layers;
    const previous = renderer.getRenderTarget();
    camera.layers.set(LAYERS.warmUp);
    renderer.setRenderTarget(target());
    renderer.render(scene, camera);
    renderer.clear();
    renderer.setRenderTarget(previous);
    camera.layers.mask = mask;
    for (const step of undo.reverse()) step();
  }
}
