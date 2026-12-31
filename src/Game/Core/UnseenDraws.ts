import * as THREE from 'three';
import { LAYERS } from '../../Config/layers';
import type { Drawable, UnseenDrawsSetup } from '../../Types/warmUp';
import { isBare } from '../Utils/isBare';
import { isDrawable } from '../Utils/isDrawable';
import { revealObject } from '../Utils/revealObject';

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
      if (!isDrawable(object)) return;
      const isShown = UnseenDraws.isShown(object) && !isBare(object);
      // a shown one can still be too far away to have cast its shadow yet
      const isDrawn = isShown && !object.castShadow;
      const kind = UnseenDraws.kindOf(object);
      if (!isDrawn && !kinds.has(kind)) kinds.set(kind, object);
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

  private learn(): void {
    this.setup.scene.traverse((object) => {
      if (!isDrawable(object)) return;
      for (const material of UnseenDraws.materialsOf(object))
        this.known.add(material);
    });
  }

  private findNew(root: THREE.Object3D): readonly Drawable[] {
    const found: Drawable[] = [];
    root.traverse((object) => {
      if (!isDrawable(object)) return;
      const materials = UnseenDraws.materialsOf(object);
      if (materials.some((material) => !this.known.has(material)))
        found.push(object);
    });
    return found;
  }

  private draw(objects: readonly Drawable[]): void {
    const { renderer, scene, camera, target } = this.setup;
    const undo = objects.map((object) => revealObject(object));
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
