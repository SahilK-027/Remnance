import * as THREE from 'three';
import { INVENTORY_MENU } from '../../../Config/inventoryMenu';
import type { BakeEntry, PreviewItem } from '../../../Types/inventory';
import { isDebugMode } from '../../Utils/debugMode';

export default class ItemPreview {
  private static readonly DRAG_TURN = 0.012; // rad per px
  private static readonly TALL_SCALE = 1.25;
  private static readonly MAX_DPR = 1.5;

  private readonly icons: Map<string, string>; // key → baked data URL or static asset
  private readonly cache: Map<string, PreviewItem>; // key → fitted model, kept so reselecting costs nothing
  private readonly queue: BakeEntry[];
  private readonly queued: Set<string>;
  private readonly baked: Set<(key: string) => void>;
  private readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer | null;
  private scene: THREE.Scene | null;
  private camera: THREE.PerspectiveCamera | null;
  private bakeScene: THREE.Scene | null;
  private bakeCamera: THREE.PerspectiveCamera | null;
  private target: THREE.WebGLRenderTarget | null;
  private pixels: Uint8Array;
  private readonly output: HTMLCanvasElement;
  private host: HTMLElement | null;
  private card: HTMLElement | null; // text card the model sits above
  private observer: ResizeObserver | null;
  private shown: PreviewItem | null;
  private isShownCached: boolean;
  private readonly centre: THREE.Vector3;
  private spin: number; // rad
  private dragX: number | null; // px
  private frame: number;
  private lastTime: number; // ms
  private isPumping: boolean;
  private isFailed: boolean;

  public constructor() {
    this.icons = new Map();
    this.cache = new Map();
    this.queue = [];
    this.queued = new Set();
    this.baked = new Set();
    this.canvas = document.createElement('canvas');
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.bakeScene = null;
    this.bakeCamera = null;
    this.target = null;
    this.pixels = new Uint8Array(0);
    this.output = document.createElement('canvas');
    this.host = null;
    this.card = null;
    this.observer = null;
    this.shown = null;
    this.isShownCached = true;
    this.centre = new THREE.Vector3();
    this.spin = 0;
    this.dragX = null;
    this.frame = 0;
    this.lastTime = 0;
    this.isPumping = false;
    this.isFailed = false;
  }

  public icon(key: string): string {
    return this.icons.get(key) ?? '';
  }

  public setIcon(key: string, url: string): void {
    this.icons.set(key, url);
  }

  public onBaked(listener: (key: string) => void): void {
    this.baked.add(listener);
  }

  public offBaked(listener: (key: string) => void): void {
    this.baked.delete(listener);
  }

  public enqueue(
    entries: readonly BakeEntry[],
    first: string | null = null,
  ): void {
    for (const entry of entries) {
      if (this.icons.has(entry.key) || this.queued.has(entry.key)) continue;
      this.queued.add(entry.key);
      if (entry.key === first) this.queue.unshift(entry);
      else this.queue.push(entry);
    }
    this.pump();
  }

  public bakeNow(entry: BakeEntry): string {
    if (!this.icons.has(entry.key)) this.bake(entry);
    return this.icon(entry.key);
  }

  public async warmUp(models: readonly THREE.Object3D[]): Promise<void> {
    if (!this.ensure()) return;
    const { renderer, bakeScene, bakeCamera, target } = this;
    if (!renderer || !bakeScene || !bakeCamera) return;
    const group = new THREE.Group();
    group.add(...models);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    const ready = renderer.compileAsync(group, bakeCamera, bakeScene);
    renderer.setRenderTarget(previous);
    await ready;
  }

  public mount(host: HTMLElement, card: HTMLElement): void {
    if (this.host === host || !this.ensure()) return;
    this.host = host;
    this.card = card;
    host.prepend(this.canvas);
    this.observer = new ResizeObserver(this.resize);
    this.observer.observe(host);
    host.addEventListener('pointerdown', this.onPointerDown);
    host.addEventListener('pointermove', this.onPointerMove);
    host.addEventListener('pointerup', this.onPointerUp);
    host.addEventListener('pointercancel', this.onPointerUp);
    this.resize();
  }

  public show(key: string, make: () => PreviewItem, isCached = true): void {
    if (!this.ensure() || !this.scene) return;
    let item = isCached ? this.cache.get(key) : undefined;
    if (!item) {
      item = make();
      if (isCached) this.cache.set(key, item);
    }
    if (this.shown !== item) {
      this.detach();
      this.shown = item;
      this.isShownCached = isCached;
      this.scene.add(item.holder);
    }
    const { holder, pose } = item;
    holder.userData.baseScale ??= holder.scale.x;
    const baseScale = holder.userData.baseScale as number;
    holder.scale.setScalar(
      baseScale * (item.isTall ? ItemPreview.TALL_SCALE : 1) * pose.viewScale,
    );
    this.spin = pose.viewYaw;
    holder.position.y = pose.lift;
    holder.rotation.set(pose.tilt, this.spin, 0);
    holder.updateMatrixWorld(true);
    new THREE.Box3().setFromObject(holder).getCenter(this.centre);
    this.resize();
    requestAnimationFrame(this.resize);
  }

  public isShowing(key: string): boolean {
    return this.shown !== null && this.cache.get(key) === this.shown;
  }

  public drop(key: string): void {
    const item = this.cache.get(key);
    if (!item || item === this.shown) return;
    this.cache.delete(key);
    item.dispose();
  }

  public clear(): void {
    this.detach();
    this.renderer?.clear();
  }

  public start(): void {
    if (this.frame || !this.renderer) return;
    this.resize();
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  public destroy(): void {
    this.stop();
    this.observer?.disconnect();
    this.detach();
    for (const item of this.cache.values()) item.dispose();
    this.cache.clear();
    this.queue.length = 0;
    this.baked.clear();
    this.target?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.canvas.remove();
    this.renderer = null;
    this.host = null;
  }

  private ensure(): boolean {
    if (this.renderer) return true;
    if (this.isFailed) return false;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        alpha: true,
        antialias: true,
      });
    } catch {
      this.isFailed = true;
      return false;
    }
    const size = INVENTORY_MENU.iconSize;
    this.renderer.debug.checkShaderErrors = isDebugMode();
    this.renderer.setClearColor(0x000000, 0);
    this.scene = ItemPreview.createScene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    this.camera.position.set(0, 0.8, 6.2);
    this.camera.lookAt(0, 0.1, 0);
    this.bakeScene = ItemPreview.createScene();
    this.bakeCamera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
    this.bakeCamera.position.set(0, 0.5, 4.8);
    this.bakeCamera.lookAt(0, 0, 0);
    this.target = new THREE.WebGLRenderTarget(size, size, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.pixels = new Uint8Array(size * size * 4);
    this.output.width = size;
    this.output.height = size;
    return true;
  }

  private bake(entry: BakeEntry): void {
    if (!this.ensure()) return;
    const { renderer, bakeScene, bakeCamera, target } = this;
    const context = this.output.getContext('2d');
    if (!renderer || !bakeScene || !bakeCamera || !target || !context) return;
    let item = this.cache.get(entry.key);
    let isTemporary = false;
    if (!item) {
      item = entry.make();
      this.cache.set(entry.key, item);
    } else if (item === this.shown) {
      item = entry.make();
      isTemporary = true;
    }
    const { holder, pose } = item;
    holder.userData.baseScale ??= holder.scale.x;
    holder.scale.setScalar(holder.userData.baseScale as number);
    holder.rotation.set(pose.tilt, pose.pose, 0);
    holder.position.y = pose.lift;
    bakeScene.add(holder);
    holder.updateMatrixWorld(true);
    item.update(0, 1.3, bakeCamera);
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(bakeScene, bakeCamera);
    const size = INVENTORY_MENU.iconSize;
    renderer.readRenderTargetPixels(target, 0, 0, size, size, this.pixels);
    renderer.setRenderTarget(previous);
    const image = context.createImageData(size, size);
    for (let row = 0; row < size; row++) {
      const from = (size - 1 - row) * size * 4;
      image.data.set(
        this.pixels.subarray(from, from + size * 4),
        row * size * 4,
      );
    }
    context.putImageData(image, 0, 0);
    this.icons.set(entry.key, this.output.toDataURL('image/png'));
    bakeScene.remove(holder);
    if (isTemporary) item.dispose();
  }

  private pump(): void {
    if (this.isPumping || this.queue.length === 0) return;
    this.isPumping = true;
    requestIdleCallback(this.step, { timeout: INVENTORY_MENU.bakeTimeout });
  }

  private readonly step = (): void => {
    const entry = this.queue.shift();
    if (entry) {
      this.bake(entry);
      this.queued.delete(entry.key);
      for (const listener of this.baked) listener(entry.key);
    }
    if (this.queue.length > 0 && this.renderer)
      requestIdleCallback(this.step, { timeout: INVENTORY_MENU.bakeTimeout });
    else this.isPumping = false;
  };

  private detach(): void {
    if (!this.shown) return;
    this.scene?.remove(this.shown.holder);
    if (!this.isShownCached) this.shown.dispose();
    this.shown = null;
  }

  private readonly resize = (): void => {
    const { renderer, camera, host } = this;
    if (!renderer || !camera || !host) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, ItemPreview.MAX_DPR),
    );
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    const centre = this.centre.clone().project(camera);
    const isTall = this.shown?.isTall ?? false;
    const shiftX = this.shown?.pose.viewShiftX ?? 0;
    const offsetY =
      ((isTall ? 0 : this.freeCentre(height)) - centre.y) * (height / 2);
    camera.setViewOffset(
      width,
      height,
      (centre.x - shiftX) * (width / 2),
      offsetY,
      width,
      height,
    );
    camera.updateProjectionMatrix();
  };

  private freeCentre(height: number): number {
    const card = this.card?.getBoundingClientRect();
    const host = this.host?.getBoundingClientRect();
    if (!card?.height || !host?.height) return 0.36;
    const top = host.top + height * 0.1;
    const bottom = Math.min(host.bottom, card.top) - height * 0.04;
    if (bottom <= top) return 0.36;
    const middle = (top + bottom) / 2 - host.top;
    return 1 - (2 * middle) / height;
  }

  private readonly loop = (now: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    const delta = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const { shown, renderer, scene, camera } = this;
    if (!shown || !renderer || !scene || !camera) return;
    shown.holder.rotation.set(shown.pose.tilt, this.spin, 0);
    shown.holder.position.y = shown.pose.lift;
    shown.holder.updateMatrixWorld(true);
    shown.update(delta, now / 1000, camera);
    renderer.render(scene, camera);
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    this.dragX = event.clientX;
    this.host?.setPointerCapture(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.dragX === null) return;
    this.spin += (event.clientX - this.dragX) * ItemPreview.DRAG_TURN;
    this.dragX = event.clientX;
  };

  private readonly onPointerUp = (): void => {
    this.dragX = null;
  };

  private static createScene(): THREE.Scene {
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a93a0, 1.7));
    const key = new THREE.DirectionalLight(0xfff4de, 2.3);
    key.position.set(3, 5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xcfe8ff, 1.1);
    rim.position.set(-4, 2, -3);
    scene.add(rim);
    return scene;
  }
}
