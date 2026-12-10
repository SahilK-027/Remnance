import * as THREE from 'three';
import flameFragment from '../../../Shaders/CookPot/flame.frag';
import flameVertex from '../../../Shaders/CookPot/flame.vert';
import steamFragment from '../../../Shaders/CookPot/steam.frag';
import steamVertex from '../../../Shaders/CookPot/steam.vert';
import type FoodModels from './FoodModels';

interface Burst {
  readonly x: number;
  readonly z: number;
  readonly time: number; // s on the pot clock when the drop lands
}

interface Flicker {
  readonly mesh: THREE.Mesh;
  readonly phase: number;
  readonly angle: number;
  readonly radius: number;
}

export default class CookPot {
  public static readonly SPOTS: readonly (readonly [number, number])[] = [
    [-0.34, -0.36],
    [0.36, -0.34],
    [-0.58, 0.16],
    [0.58, 0.18],
    [0, 0.44],
  ];

  private static readonly COOK_TIME = 2.3; // s from Cook to the reveal
  private static readonly PIXEL_SCALE = 1.5;
  private static readonly BROTH_Y = 1.13;
  private static readonly ITEM_Y = 1.28;
  private static readonly ITEM_SCALE = 0.25;
  private static readonly DROP_HEIGHT = 1.2;
  private static readonly SPLASH_DELAY = 0.17; // s, the drop's fall time
  private static readonly DISH_SCALE = 0.66;
  private static readonly DISH_Y = 2.05;
  private static readonly SIMMER = 0.45; // heat under a finished dish
  private static readonly STEP_FPS = 12; // drawn-frame rate of fire, sparks and bubbles
  private static readonly FLAMES = [
    { seed: 3.1, isRing: true, base: 0.95, fall: 1.5, radius: [0.1, 1.2] },
    { seed: 9.7, isRing: false, base: 1.1, fall: 0.95, radius: [0, 0] },
    { seed: 17.3, isRing: false, base: 0.3, fall: 1.05, radius: [0, 0] },
  ] as const;

  private readonly canvas: HTMLCanvasElement;
  private readonly models: FoodModels;
  private readonly puff: THREE.Texture;
  private renderer: THREE.WebGLRenderer | null;
  private scene: THREE.Scene | null;
  private camera: THREE.PerspectiveCamera | null;
  private fireLight: THREE.PointLight | null;
  private readonly flames: THREE.ShaderMaterial[];
  private readonly sparks: Flicker[];
  private readonly bubbles: Flicker[];
  private readonly splashRings: THREE.Mesh<
    THREE.RingGeometry,
    THREE.MeshBasicMaterial
  >[];
  private readonly splashPuffs: THREE.Sprite[];
  private readonly bursts: Burst[];
  private readonly items: THREE.Group;
  private steam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
  private dish: THREE.Object3D | null;
  private onDone: (() => void) | null;
  private cookTime: number; // s since Cook, -1 when idle
  private heat: number; // 0 idle to 1 full boil
  private boilPhase: number;
  private sparkPhase: number;
  private lookY: number;
  private flash: number;
  private readonly startTime: number; // ms
  private lastTime: number; // ms
  private frame: number; // requestAnimationFrame id, 0 when stopped
  private isFailed: boolean;

  public onFlash: ((opacity: number) => void) | null;

  public constructor(models: FoodModels, puff: THREE.Texture) {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'food-pot';
    this.models = models;
    this.puff = puff;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.fireLight = null;
    this.flames = [];
    this.sparks = [];
    this.bubbles = [];
    this.splashRings = [];
    this.splashPuffs = [];
    this.bursts = [];
    this.items = new THREE.Group();
    this.steam = null;
    this.dish = null;
    this.onDone = null;
    this.cookTime = -1;
    this.heat = 0;
    this.boilPhase = 0;
    this.sparkPhase = 0;
    this.lookY = 0.35;
    this.flash = 0;
    this.startTime = performance.now();
    this.lastTime = this.startTime;
    this.frame = 0;
    this.isFailed = false;
    this.onFlash = null;
  }

  private get now(): number {
    return (performance.now() - this.startTime) / 1000;
  }

  public mount(host: HTMLElement): void {
    if (!this.build()) return;
    if (this.canvas.parentNode !== host) host.prepend(this.canvas);
    if (this.frame) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  public setItems(ids: readonly string[], spots: readonly number[]): void {
    if (!this.scene) return;
    this.items.clear();
    ids.forEach((id, i) => {
      const spot = CookPot.SPOTS[spots[i] ?? 0] ?? [0, 0];
      const [x, z] = spot;
      const item = this.models.fittedFood(id);
      item.scale.multiplyScalar(CookPot.ITEM_SCALE);
      const y = CookPot.ITEM_Y + (z < 0 ? 0.1 : 0);
      item.position.set(x, y, z);
      item.rotation.set(0.75, x * 0.5, 0);
      item.userData.baseY = y;
      this.items.add(item);
    });
  }

  public drop(spot: number): void {
    if (!this.scene) return;
    const item = this.items.children.at(-1);
    if (item) item.position.y += CookPot.DROP_HEIGHT;
    const [x, z] = CookPot.SPOTS[spot] ?? [0, 0];
    this.bursts.push({ x, z, time: this.now + CookPot.SPLASH_DELAY });
  }

  public cook(onDone: () => void): void {
    this.onDone = onDone;
    this.cookTime = 0;
    if (this.scene) return;
    this.onDone = null;
    onDone();
  }

  public cancel(): void {
    this.onDone = null;
    this.endCook();
  }

  public endCook(): void {
    this.cookTime = -1;
  }

  public showDish(model: THREE.Object3D | null, isRising = false): void {
    if (!this.scene) return;
    if (this.dish) this.scene.remove(this.dish);
    this.dish = null;
    if (!model) return;
    const dish = model.clone();
    dish.scale.multiplyScalar(CookPot.DISH_SCALE);
    dish.position.set(0, isRising ? 1.4 : 1.8, 0);
    this.scene.add(dish);
    this.dish = dish;
  }

  public destroy(): void {
    this.stop();
    this.scene?.traverse((child) => {
      if (child.userData.isEffect !== true) return;
      if (child instanceof THREE.Mesh) {
        (child.geometry as THREE.BufferGeometry).dispose();
        if (child.material instanceof THREE.Material) child.material.dispose();
      } else if (child instanceof THREE.Sprite) child.material.dispose();
    });
    this.renderer?.dispose();
    this.canvas.remove();
  }

  private readonly loop = (time: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    this.render(time);
  };

  private build(): boolean {
    if (this.scene) return true;
    if (this.isFailed) return false;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
        premultipliedAlpha: false,
      });
    } catch {
      this.isFailed = true;
      return false;
    }
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9c98a', 1.9));
    const sun = new THREE.DirectionalLight('#fff3d6', 1.6);
    sun.position.set(-3, 6, 4);
    scene.add(sun);
    this.fireLight = new THREE.PointLight('#ffb060', 2.5, 5, 1.6);
    this.fireLight.position.set(0, 0.5, 0.3);
    scene.add(this.fireLight);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    this.camera.position.set(0, 3.7, 4.0);
    scene.add(this.models.pot());
    this.addFlames(scene);
    this.addSparks(scene);
    scene.add(this.items);
    this.addSteam(scene);
    this.addBubbles(scene);
    this.addSplash(scene);
    this.scene = scene;
    return true;
  }

  private addFlames(scene: THREE.Scene): void {
    const shapes = [
      (): THREE.BufferGeometry => new THREE.RingGeometry(0.1, 1.2, 72, 1),
      (): THREE.BufferGeometry =>
        new THREE.CylinderGeometry(0.9, 0.35, 0.9, 72, 1, true),
      (): THREE.BufferGeometry =>
        new THREE.CylinderGeometry(1.32, 0.95, 0.8, 72, 1, true),
    ];
    const heights = [0.02, 0.45, 1.0];
    CookPot.FLAMES.forEach((flame, i) => {
      const material = new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        vertexShader: flameVertex,
        fragmentShader: flameFragment,
        uniforms: {
          uTime: { value: 0 },
          uHeat: { value: 0 },
          uSeed: { value: flame.seed },
          uRing: { value: flame.isRing ? 1 : 0 },
          uBase: { value: flame.base },
          uFall: { value: flame.fall },
          uRadius: { value: new THREE.Vector2(...flame.radius) },
        },
      });
      const shape = shapes[i];
      if (!shape) return;
      const mesh = new THREE.Mesh(shape(), material);
      if (flame.isRing) mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = heights[i] ?? 0;
      mesh.userData.isEffect = true;
      this.flames.push(material);
      scene.add(mesh);
    });
  }

  private addSparks(scene: THREE.Scene): void {
    for (let i = 0; i < 7; i++) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.05, 0.08),
        new THREE.MeshBasicMaterial({
          color: i % 2 ? '#f0452a' : '#ff9a4a',
          side: THREE.DoubleSide,
        }),
      );
      mesh.userData.isEffect = true;
      this.sparks.push({
        mesh,
        phase: Math.random(),
        angle: Math.random() * Math.PI * 2,
        radius: 0,
      });
      scene.add(mesh);
    }
  }

  private addSteam(scene: THREE.Scene): void {
    this.steam = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 2.0),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: steamVertex,
        fragmentShader: steamFragment,
        uniforms: { uTime: { value: 0 }, uAmount: { value: 0 } },
      }),
    );
    this.steam.position.set(0, 2.2, 0);
    this.steam.renderOrder = 5;
    this.steam.userData.isEffect = true;
    scene.add(this.steam);
  }

  private addBubbles(scene: THREE.Scene): void {
    for (let i = 0; i < 16; i++) {
      const mesh = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1, 20),
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          side: THREE.DoubleSide,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData.isEffect = true;
      this.bubbles.push({
        mesh,
        phase: Math.random(),
        angle: Math.random() * Math.PI * 2,
        radius: 0.15 + Math.random() * 0.75,
      });
      scene.add(mesh);
    }
  }

  private addSplash(scene: THREE.Scene): void {
    for (let i = 0; i < 12; i++) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.8, 1, 24),
        new THREE.MeshBasicMaterial({
          color: '#ffffff',
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.visible = false;
      ring.userData.isEffect = true;
      this.splashRings.push(ring);
      scene.add(ring);
      const puff = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.puff,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      puff.visible = false;
      puff.renderOrder = 6;
      puff.userData.isEffect = true;
      this.splashPuffs.push(puff);
      scene.add(puff);
    }
  }

  private updateSplash(time: number): void {
    while (this.bursts[0] && time - this.bursts[0].time > 1.3)
      this.bursts.shift();
    let ringIndex = 0;
    let puffIndex = 0;
    for (const burst of this.bursts) {
      const age = time - burst.time;
      if (age < 0) continue;
      for (let j = 0; j < 3; j++) {
        const ring = this.splashRings[ringIndex++];
        if (!ring) break;
        const ringAge = age - j * 0.12;
        ring.visible = ringAge > 0 && ringAge < 0.6;
        if (!ring.visible) continue;
        ring.position.set(burst.x, 1.135 + j * 0.001, burst.z);
        ring.scale.setScalar(0.12 + ringAge * 0.55);
        ring.material.opacity = 0.9 * (1 - ringAge / 0.6);
      }
      for (let j = 0; j < 3; j++) {
        const puff = this.splashPuffs[puffIndex++];
        if (!puff) break;
        const puffAge = age - j * 0.07;
        puff.visible = puffAge > 0 && puffAge < 1.1;
        if (!puff.visible) continue;
        puff.position.set(
          burst.x + (j - 1) * 0.12 * (0.4 + puffAge),
          1.3 + puffAge * 0.85,
          burst.z + 0.05,
        );
        puff.scale.setScalar(0.22 + puffAge * 0.4);
        puff.material.opacity = 0.6 * (1 - puffAge / 1.1);
      }
    }
    for (; ringIndex < this.splashRings.length; ringIndex++) {
      const ring = this.splashRings[ringIndex];
      if (ring) ring.visible = false;
    }
    for (; puffIndex < this.splashPuffs.length; puffIndex++) {
      const puff = this.splashPuffs[puffIndex];
      if (puff) puff.visible = false;
    }
  }

  private render(now: number): void {
    const { renderer, scene, camera, steam, fireLight } = this;
    if (!renderer || !scene || !camera || !steam || !fireLight) return;
    if (!this.canvas.isConnected) return;
    const time = (now - this.startTime) / 1000;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    const pixelWidth = Math.floor(width * CookPot.PIXEL_SCALE);
    if (this.canvas.width !== pixelWidth) {
      renderer.setSize(
        pixelWidth,
        Math.floor(height * CookPot.PIXEL_SCALE),
        false,
      );
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const isCooking = this.cookTime >= 0;
    const target = !isCooking
      ? 0
      : this.dish
        ? CookPot.SIMMER
        : Math.min(1, this.cookTime);
    this.heat += (target - this.heat) * Math.min(1, delta * 2.5);
    const heat = this.heat;
    this.boilPhase += delta * (0.6 + heat);
    this.sparkPhase += delta * (0.5 + heat * 0.4);
    for (const material of this.flames) {
      const { uTime, uHeat } = material.uniforms;
      if (uTime) uTime.value = time;
      if (uHeat) uHeat.value = heat;
    }
    this.updateSplash(time);
    this.updateSparks(heat);
    fireLight.intensity = (2.2 + Math.sin(time * 13) * 0.4) * (1 + heat * 0.8);
    this.updateItems(time, delta, isCooking);
    this.updateBubbles(heat);
    steam.quaternion.copy(camera.quaternion);
    const { uTime, uAmount } = steam.material.uniforms;
    if (uTime) uTime.value = time;
    if (uAmount) uAmount.value = 0.4 + heat * 0.6;
    this.updateCook(delta, isCooking);
    this.onFlash?.(this.flash);
    const dish = this.dish;
    if (dish) {
      dish.position.y +=
        (CookPot.DISH_Y - dish.position.y) * Math.min(1, delta * 3);
      dish.rotation.y += delta * 0.9;
      dish.rotation.x = 0.6;
    }
    this.lookY += ((dish ? 1.25 : 0.35) - this.lookY) * Math.min(1, delta * 3);
    camera.position.x = Math.sin(time * 0.2) * 0.3;
    camera.lookAt(0, this.lookY, 0);
    renderer.render(scene, camera);
  }

  private static stepped(phase: number, offset: number): number {
    return (
      (Math.floor(phase * CookPot.STEP_FPS) / CookPot.STEP_FPS + offset) % 1
    );
  }

  private updateSparks(heat: number): void {
    for (const spark of this.sparks) {
      const progress = CookPot.stepped(this.sparkPhase, spark.phase);
      const radius = 1.0 + progress * 0.3;
      spark.mesh.position.set(
        Math.cos(spark.angle + progress) * radius,
        0.6 + progress * (1.6 + heat),
        Math.sin(spark.angle + progress) * radius,
      );
      spark.mesh.rotation.set(progress * 5, spark.angle, progress * 3);
      spark.mesh.visible = heat > 0.2 && progress < 0.8;
    }
  }

  private updateBubbles(heat: number): void {
    this.bubbles.forEach((bubble, i) => {
      const progress = CookPot.stepped(this.boilPhase, bubble.phase);
      bubble.mesh.visible = i < 5 + heat * 11 && progress < 0.85;
      bubble.mesh.position.set(
        Math.cos(bubble.angle) * bubble.radius,
        CookPot.BROTH_Y,
        Math.sin(bubble.angle) * bubble.radius * 0.9,
      );
      bubble.mesh.scale.setScalar(
        (0.03 + 0.05 * bubble.phase) *
          (0.4 + progress * 1.2) *
          (1 + heat * 0.5),
      );
    });
  }

  private updateItems(time: number, delta: number, isCooking: boolean): void {
    this.items.children.forEach((item, i) => {
      const baseY = Number(item.userData.baseY);
      item.position.y += (baseY - item.position.y) * Math.min(1, delta * 10);
      if (!isCooking) return;
      item.rotation.y += delta * (2 + i);
      item.position.y =
        baseY +
        Math.sin(time * 14 + i) * 0.03 -
        Math.max(0, this.cookTime - 1.2) * 0.4;
    });
  }

  private updateCook(delta: number, isCooking: boolean): void {
    if (isCooking && !this.dish && this.onDone) {
      this.cookTime += delta;
      this.flash = Math.max(
        0,
        0.7 - Math.abs(this.cookTime - CookPot.COOK_TIME) * 2.8,
      );
      if (this.cookTime >= CookPot.COOK_TIME) {
        const done = this.onDone;
        this.onDone = null;
        done();
      }
    } else if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - delta * 2.5);
    }
  }
}
