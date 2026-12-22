import * as THREE from 'three';
import brothFragment from '../../../Shaders/CookPot/broth.frag';
import brothVertex from '../../../Shaders/CookPot/broth.vert';
import flameFragment from '../../../Shaders/CookPot/flame.frag';
import flameVertex from '../../../Shaders/CookPot/flame.vert';
import leavesFragment from '../../../Shaders/CookPot/leaves.frag';
import splashFragment from '../../../Shaders/CookPot/splash.frag';
import splashVertex from '../../../Shaders/CookPot/splash.vert';
import steamFragment from '../../../Shaders/CookPot/steam.frag';
import surfaceVertex from '../../../Shaders/CookPot/surface.vert';
import emberFragment from '../../../Shaders/Shrine/ember.frag';
import noise from '../../../Shaders/Shrine/noise.glsl';
import emberVertex from '../../../Shaders/Shrine/particle.vert';
import { isDebugMode } from '../../Utils/debugMode';
import FoodModels from './FoodModels';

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
  private static readonly BROTH_Y = 1.27;
  private static readonly BROTH_RADIUS = 0.965; // the bowl's inner wall at that height
  private static readonly ITEM_Y = 1.3; // centre of a floating food, so about half of it is under
  private static readonly ITEM_REACH = 0.2; // scene units the broth reacts around a food
  private static readonly ITEM_SCALE = 0.25;
  private static readonly DROP_HEIGHT = 1.2;
  private static readonly FALL_TIME = 0.26; // s
  private static readonly DIP_DEPTH = 0.11; // how far a landing food plunges before it bobs up
  private static readonly BURST_TIME = 1.4; // s until a splash slot is free again
  private static readonly DROPS_PER_BURST = 16;
  private static readonly PUFF_TIME = 1.1; // s
  private static readonly PUFFS_PER_BURST = 3;
  private static readonly MAX_BURSTS = 5;
  private static readonly SCENE_ZOOM = 0.9; // under 1 shrinks the whole scene in its panel
  private static readonly DISH_ORDER = 3.5; // drawn after the steam and puffs, so they never cut through it
  private static readonly DISH_SCALE = 0.66;
  private static readonly DISH_Y = 2.05;
  private static readonly DISH_TILT = 0.45; // rad toward the camera
  private static readonly SIMMER = 0.45; // heat under a finished dish
  private static readonly HOP_TIME = 0.4; // s per bounce of the pot
  private static readonly HOP_HEIGHT = 0.26;
  private static readonly HOP_LAG = 0.035; // s each ingredient trails the one before it
  private static readonly TOSS_START = 1.2; // s after Cook, three hops in
  private static readonly TOSS_TIME = 0.75; // s
  private static readonly TOSS_HEIGHT = 0.85;
  private static readonly SINK_SPEED = 3; // scene units per s once the toss lands
  private static readonly LEAVES_TIME = 2.4; // s
  private static readonly LEAVES_SIZE = [3.4, 2.8] as const;
  private static readonly BOWL_LIFT = 0.2; // share of a hop the bowl itself rises
  // The back cards end below BROTH_Y so no tip pokes through the broth.
  private static readonly FLAME_CARDS = [
    { x: 0, y: 0.1, z: -0.4, width: 1.6, height: 0.95 },
    { x: -0.1, y: 0.08, z: 0.2, width: 1.8, height: 0.95 },
    { x: 0.04, y: 0.06, z: 0.95, width: 1.85, height: 0.98 },
  ] as const;
  private static readonly EMBER_COUNT = 8;
  private static readonly EMBER_RADIUS = { min: 0.5, span: 0.65 };
  private static readonly FIRE_LIGHT = 9;
  private static readonly COLORS = {
    brothDeep: '#d0641c',
    brothShallow: '#f7b445',
    brothOil: '#d8401a',
    brothHerb: '#4f7d28',
    brothGleam: '#fff1cf',
    flameCore: '#ffc136',
    flameBody: '#ff7d1c',
    flameRim: '#b8260e',
    fireLight: '#ff6a24',
    steamLit: '#fff3df',
    steamShade: '#a08f80',
    leafGreen: '#8fa83a',
    leafGold: '#e9b445',
    leafRust: '#cf6a2c',
    glint: '#ffe3a0',
    sky: '#dfe6ee',
    ground: '#8f6d4c',
    sun: '#ffeccb',
    rim: '#ffe4c4',
  } as const;

  private readonly canvas: HTMLCanvasElement;
  private readonly models: FoodModels;
  private readonly puff: THREE.Texture;
  private renderer: THREE.WebGLRenderer | null;
  private scene: THREE.Scene | null;
  private camera: THREE.PerspectiveCamera | null;
  private fireLight: THREE.PointLight | null;
  private bowl: THREE.Object3D | null;
  private readonly time: THREE.IUniform<number>; // s on the pot clock, drives the embers and steam
  private readonly flow: THREE.IUniform<number>; // eased clock that runs faster with heat, drives the fire and broth
  private readonly boil: THREE.IUniform<number>; // eased heat, 0 idle to 1 full boil
  private splashes: THREE.Mesh | null;
  private readonly splashPuffs: THREE.Sprite[];
  private readonly bursts: THREE.IUniform<THREE.Vector4[]>; // x, z, s since landing (negative when idle), seed
  private readonly burstTimes: number[]; // s on the pot clock each burst slot lands
  private readonly foods: THREE.IUniform<THREE.Vector4[]>; // x, z, reach and strength of each floating food
  private readonly landings: Map<number, number>; // spot → s on the pot clock its food lands
  private readonly items: THREE.Group;
  private steam: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
  private leaves: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null;
  private dish: THREE.Object3D | null;
  private readonly dishMaterials: Map<THREE.Material, THREE.Material>; // food material → owned copy sorted with the see-through effects, kept so its shader stays compiled
  private onDone: (() => void) | null;
  private cookTime: number; // s since Cook, -1 when idle
  private finishTime: number; // s since the dish came up, -1 when idle
  private nextBurst: number; // burst slot the next splash takes
  private sunkCount: number; // foods back in the broth after the toss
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
    this.bowl = null;
    this.time = { value: 0 };
    this.flow = { value: 0 };
    this.boil = { value: 0 };
    this.splashes = null;
    this.splashPuffs = [];
    const slots = Array.from({ length: CookPot.MAX_BURSTS });
    this.bursts = { value: slots.map(() => new THREE.Vector4(0, 0, -1, 0)) };
    this.burstTimes = slots.map(() => -CookPot.BURST_TIME);
    this.foods = { value: slots.map(() => new THREE.Vector4()) };
    this.landings = new Map();
    this.items = new THREE.Group();
    this.steam = null;
    this.leaves = null;
    this.dish = null;
    this.dishMaterials = new Map();
    this.onDone = null;
    this.cookTime = -1;
    this.finishTime = -1;
    this.nextBurst = 0;
    this.sunkCount = 0;
    this.lookY = 0.42;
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

  public async warmUp(): Promise<void> {
    if (!this.build()) return;
    const { renderer, scene, camera } = this;
    if (!renderer || !scene || !camera) return;
    const samples = this.models.samples();
    const group = new THREE.Group();
    for (const sample of samples) {
      const dish = sample.clone();
      this.layerDish(dish);
      group.add(sample, dish);
    }
    CookPot.shade(group);
    scene.add(group);
    await renderer.compileAsync(scene, camera);
    scene.traverse((child) => {
      child.visible = true;
      child.frustumCulled = false;
    });
    renderer.render(scene, camera);
    renderer.clear();
    scene.remove(group);
    for (const sample of samples) FoodModels.disposeOwn(sample);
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
      const spot = spots[i] ?? 0;
      const [x, z] = CookPot.SPOTS[spot] ?? [0, 0];
      const item = this.models.fittedFood(id);
      item.scale.multiplyScalar(CookPot.ITEM_SCALE);
      const y = CookPot.ITEM_Y + (z < 0 ? 0.02 : 0);
      item.position.set(x, y, z);
      item.rotation.set(0.75, x * 0.5, 0);
      item.userData.baseY = y;
      item.userData.spot = spot;
      CookPot.shade(item);
      this.items.add(item);
    });
  }

  public drop(spot: number): void {
    if (!this.scene) return;
    const time = this.now + CookPot.FALL_TIME;
    const [x, z] = CookPot.SPOTS[spot] ?? [0, 0];
    this.landings.set(spot, time);
    this.splash(x, z, time);
  }

  public cook(onDone: () => void): void {
    this.onDone = onDone;
    this.cookTime = 0;
    this.sunkCount = 0;
    this.finishTime = -1;
    if (this.scene) return;
    this.onDone = null;
    onDone();
  }

  public cancel(): void {
    this.onDone = null;
    this.finishTime = -1;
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
    dish.position.set(0, isRising ? 1.05 : 1.8, 0);
    CookPot.shade(dish);
    this.layerDish(dish);
    if (isRising) {
      this.finishTime = 0;
      this.splash(0, 0, this.now);
    }
    this.scene.add(dish);
    this.dish = dish;
  }

  public destroy(): void {
    this.stop();
    this.scene?.traverse((child) => {
      if (child.userData.isEffect !== true) return;
      if (child instanceof THREE.InstancedMesh) child.dispose();
      if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
        (child.geometry as THREE.BufferGeometry).dispose();
        if (child.material instanceof THREE.Material) child.material.dispose();
      } else if (child instanceof THREE.Sprite) child.material.dispose();
    });
    for (const material of this.dishMaterials.values()) material.dispose();
    this.dishMaterials.clear();
    this.fireLight?.dispose();
    this.renderer?.dispose();
    this.canvas.remove();
  }

  private layerDish(dish: THREE.Object3D): void {
    const copy = (source: THREE.Material): THREE.Material => {
      let material = this.dishMaterials.get(source);
      if (!material) {
        material = source.clone();
        material.transparent = true;
        material.forceSinglePass = true;
        this.dishMaterials.set(source, material);
      }
      return material;
    };
    dish.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const source = child.material as THREE.Material | THREE.Material[];
      child.material = Array.isArray(source) ? source.map(copy) : copy(source);
      child.renderOrder = CookPot.DISH_ORDER;
    });
  }

  private readonly loop = (time: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    this.update(time);
  };

  private build(): boolean {
    if (this.scene) return true;
    if (this.isFailed) return false;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: true,
      });
    } catch {
      this.isFailed = true;
      return false;
    }
    this.renderer.debug.checkShaderErrors = isDebugMode();
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    const scene = new THREE.Scene();
    this.addLights(scene);
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
    this.camera.position.set(0, 2.75, 4.75);
    this.camera.zoom = CookPot.SCENE_ZOOM;
    const pot = this.models.pot();
    this.bowl = pot.getObjectByName('pot_bowl') ?? null;
    this.bowl?.traverse((child) => {
      if (child instanceof THREE.Mesh) child.castShadow = true;
    });
    this.addBroth(this.bowl ?? pot);
    scene.add(pot);
    scene.add(this.items);
    this.addFlames(scene);
    this.addEmbers(scene);
    this.addSteam(scene);
    this.addSplashes(scene);
    this.addPuffs(scene);
    this.addFinish(scene);
    this.scene = scene;
    return true;
  }

  private addLights(scene: THREE.Object3D): void {
    const { sky, ground, sun, rim, fireLight } = CookPot.COLORS;
    scene.add(new THREE.HemisphereLight(sky, ground, 2.1));
    const key = new THREE.DirectionalLight(sun, 2.9);
    key.position.set(-3, 6, 4);
    scene.add(key);
    const back = new THREE.DirectionalLight(rim, 2.2);
    back.position.set(3, 3, -4);
    scene.add(back);
    this.fireLight = new THREE.PointLight(
      fireLight,
      CookPot.FIRE_LIGHT,
      6,
      1.6,
    );
    this.fireLight.position.set(0, 0.42, 0.5);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(256, 256);
    this.fireLight.shadow.camera.near = 0.05;
    this.fireLight.shadow.camera.far = 6;
    this.fireLight.shadow.bias = -0.005;
    scene.add(this.fireLight);
  }

  private addBroth(bowl: THREE.Object3D): void {
    const { brothDeep, brothShallow, brothOil, brothHerb, brothGleam } =
      CookPot.COLORS;
    const broth = new THREE.Mesh(
      new THREE.CircleGeometry(CookPot.BROTH_RADIUS, 48),
      new THREE.ShaderMaterial({
        transparent: true,
        vertexShader: brothVertex,
        fragmentShader: noise + brothFragment,
        uniforms: {
          uFlow: this.flow,
          uHeat: this.boil,
          uRadius: { value: CookPot.BROTH_RADIUS },
          uBursts: this.bursts,
          uFoods: this.foods,
          uOil: { value: new THREE.Color(brothOil) },
          uHerb: { value: new THREE.Color(brothHerb) },
          uDeep: { value: new THREE.Color(brothDeep) },
          uShallow: { value: new THREE.Color(brothShallow) },
          uGleam: { value: new THREE.Color(brothGleam) },
        },
      }),
    );
    broth.rotation.x = -Math.PI / 2;
    broth.position.y = CookPot.BROTH_Y;
    broth.userData.isEffect = true;
    bowl.add(broth);
  }

  private addFlames(scene: THREE.Object3D): void {
    const { flameCore, flameBody, flameRim } = CookPot.COLORS;
    const cards = CookPot.FLAME_CARDS;
    const flames = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: flameVertex,
        fragmentShader: noise + flameFragment,
        uniforms: {
          uFlow: this.flow,
          uHeat: this.boil,
          uCore: { value: new THREE.Color(flameCore) },
          uBody: { value: new THREE.Color(flameBody) },
          uRim: { value: new THREE.Color(flameRim) },
        },
      }),
      cards.length,
    );
    const matrix = new THREE.Matrix4();
    cards.forEach(({ x, y, z, width, height }, i) => {
      matrix.makeScale(width, height, 1).setPosition(x, y, z);
      flames.setMatrixAt(i, matrix);
    });
    flames.frustumCulled = false;
    flames.renderOrder = 1;
    flames.userData.isEffect = true;
    scene.add(flames);
  }

  private addEmbers(scene: THREE.Object3D): void {
    const count = CookPot.EMBER_COUNT;
    const { min, span } = CookPot.EMBER_RADIUS;
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = min + Math.random() * span;
      positions.set(
        [Math.cos(angle) * radius, 0.15, Math.sin(angle) * radius],
        i * 3,
      );
      seeds.set([Math.random(), 0.7 + Math.random() * 0.8, angle], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
    const embers = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        defines: { EMBER: '' },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: emberVertex,
        fragmentShader: emberFragment,
        uniforms: {
          uTime: this.time,
          uRise: { value: 2.2 },
          uDrift: { value: 0.9 },
          uSize: { value: new THREE.Vector2(0.12, 0.1) },
          uBody: { value: new THREE.Color(CookPot.COLORS.flameBody) },
          uCore: { value: new THREE.Color(CookPot.COLORS.flameCore) },
        },
      }),
    );
    embers.frustumCulled = false;
    embers.renderOrder = 4;
    embers.userData.isEffect = true;
    scene.add(embers);
  }

  private addSteam(scene: THREE.Object3D): void {
    const { steamLit, steamShade } = CookPot.COLORS;
    this.steam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: surfaceVertex,
        fragmentShader: noise + steamFragment,
        uniforms: {
          uTime: this.time,
          uAmount: { value: 0 },
          uLit: { value: new THREE.Color(steamLit) },
          uShade: { value: new THREE.Color(steamShade) },
        },
      }),
    );
    this.steam.position.set(0, 2.3, -0.15);
    this.steam.renderOrder = 2;
    this.steam.userData.isEffect = true;
    scene.add(this.steam);
  }

  private addSplashes(scene: THREE.Object3D): void {
    const { brothDeep, brothShallow, brothGleam } = CookPot.COLORS;
    const count = CookPot.MAX_BURSTS * CookPot.DROPS_PER_BURST;
    const drops = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const slot = Math.floor(i / CookPot.DROPS_PER_BURST);
      const angle =
        ((i % CookPot.DROPS_PER_BURST) / CookPot.DROPS_PER_BURST) * Math.PI * 2;
      drops.set(
        [
          slot,
          angle + Math.random() * 0.5,
          Math.random(),
          0.03 + Math.random() ** 2 * 0.055,
        ],
        i * 4,
      );
    }
    const plane = new THREE.PlaneGeometry(1, 1);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = plane.index;
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('uv', plane.getAttribute('uv'));
    geometry.setAttribute(
      'aDrop',
      new THREE.InstancedBufferAttribute(drops, 4),
    );
    geometry.instanceCount = count;
    const splashes = new THREE.Mesh(
      geometry,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: splashVertex,
        fragmentShader: splashFragment,
        uniforms: {
          uBursts: this.bursts,
          uSurface: { value: CookPot.BROTH_Y },
          uDeep: { value: new THREE.Color(brothDeep) },
          uShallow: { value: new THREE.Color(brothShallow) },
          uGleam: { value: new THREE.Color(brothGleam) },
        },
      }),
    );
    splashes.frustumCulled = false;
    splashes.renderOrder = 5;
    splashes.userData.isEffect = true;
    scene.add(splashes);
    this.splashes = splashes;
  }

  private addPuffs(scene: THREE.Object3D): void {
    const puffCount = CookPot.MAX_BURSTS * CookPot.PUFFS_PER_BURST;
    for (let i = 0; i < puffCount; i++) {
      const puff = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.puff,
          color: CookPot.COLORS.steamLit,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      puff.visible = false;
      puff.renderOrder = 3;
      puff.userData.isEffect = true;
      this.splashPuffs.push(puff);
      scene.add(puff);
    }
  }

  private addFinish(scene: THREE.Object3D): void {
    const { leafGreen, leafGold, leafRust, glint } = CookPot.COLORS;
    this.leaves = new THREE.Mesh(
      new THREE.PlaneGeometry(...CookPot.LEAVES_SIZE),
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: surfaceVertex,
        fragmentShader: noise + leavesFragment,
        uniforms: {
          uTime: { value: 0 },
          uLength: { value: CookPot.LEAVES_TIME },
          uSize: { value: new THREE.Vector2(...CookPot.LEAVES_SIZE) },
          uGreen: { value: new THREE.Color(leafGreen) },
          uGold: { value: new THREE.Color(leafGold) },
          uRust: { value: new THREE.Color(leafRust) },
          uGlint: { value: new THREE.Color(glint) },
        },
      }),
    );
    this.leaves.position.set(0, 1.85, 1.05);
    this.leaves.visible = false;
    this.leaves.renderOrder = 6;
    this.leaves.userData.isEffect = true;
    scene.add(this.leaves);
  }

  private updateFinish(delta: number, camera: THREE.Camera): void {
    const { leaves } = this;
    if (!leaves) return;
    if (this.finishTime >= 0) this.finishTime += delta;
    if (this.finishTime > CookPot.LEAVES_TIME) this.finishTime = -1;
    leaves.visible = this.finishTime >= 0;
    leaves.quaternion.copy(camera.quaternion);
    const { uTime } = leaves.material.uniforms;
    if (uTime) uTime.value = Math.max(0, this.finishTime);
  }

  private splash(x: number, z: number, time: number): void {
    const slot = this.nextBurst;
    this.nextBurst = (slot + 1) % CookPot.MAX_BURSTS;
    this.burstTimes[slot] = time;
    this.bursts.value[slot]?.set(x, z, -1, Math.random() * Math.PI * 2);
  }

  private updateSplashes(time: number): void {
    this.bursts.value.forEach((burst, i) => {
      const age = time - (this.burstTimes[i] ?? 0);
      burst.z = age < CookPot.BURST_TIME ? age : -1;
    });
    if (this.splashes)
      this.splashes.visible = this.bursts.value.some(({ z }) => z >= 0);
    this.splashPuffs.forEach((puff, i) => {
      const slot = i % CookPot.PUFFS_PER_BURST;
      const burst = this.bursts.value[Math.floor(i / CookPot.PUFFS_PER_BURST)];
      const age = burst ? burst.z - slot * 0.07 : -1;
      puff.visible = age > 0 && age < CookPot.PUFF_TIME;
      if (!burst || !puff.visible) return;
      puff.position.set(
        burst.x + (slot - 1) * 0.12 * (0.4 + age),
        CookPot.ITEM_Y + age * 0.85,
        burst.y + 0.05,
      );
      puff.scale.setScalar(0.25 + age * 0.55);
      puff.material.opacity = 0.22 * (1 - age / CookPot.PUFF_TIME);
    });
  }

  private resize(width: number, height: number): void {
    const { renderer, camera } = this;
    const pixelWidth = Math.floor(width * CookPot.PIXEL_SCALE);
    if (!renderer || !camera || this.canvas.width === pixelWidth) return;
    renderer.setSize(
      pixelWidth,
      Math.floor(height * CookPot.PIXEL_SCALE),
      false,
    );
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  private update(now: number): void {
    const { renderer, scene, camera, steam, fireLight } = this;
    if (!renderer || !scene || !camera || !steam || !fireLight) return;
    if (!this.canvas.isConnected) return;
    const time = (now - this.startTime) / 1000;
    const delta = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    this.resize(width, height);
    const isCooking = this.cookTime >= 0;
    const target = !isCooking
      ? 0
      : this.dish
        ? CookPot.SIMMER
        : Math.min(1, this.cookTime);
    this.boil.value += (target - this.boil.value) * Math.min(1, delta * 2.5);
    const heat = this.boil.value;
    this.time.value = time;
    this.flow.value += delta * (0.75 + heat * 0.65);
    fireLight.intensity =
      CookPot.FIRE_LIGHT *
      (1 + heat * 0.6) *
      (1 + Math.sin(time * 11) * 0.06 + Math.sin(time * 17.3) * 0.05);
    this.updateItems(time, delta, isCooking);
    this.updateBowl(delta, isCooking);
    this.updateSplashes(time);
    steam.quaternion.copy(camera.quaternion);
    const { uAmount } = steam.material.uniforms;
    if (uAmount) uAmount.value = 0.35 + heat * 0.65;
    this.updateCook(delta, isCooking);
    this.updateFinish(delta, camera);
    this.onFlash?.(this.flash);
    const dish = this.dish;
    if (dish) {
      dish.position.y +=
        (CookPot.DISH_Y - dish.position.y) * Math.min(1, delta * 3);
      dish.rotation.y += delta * 0.9;
      dish.rotation.x = CookPot.DISH_TILT;
    }
    const isLookingUp = dish !== null || this.cookTime >= CookPot.TOSS_START;
    this.lookY +=
      ((isLookingUp ? 1.25 : 0.42) - this.lookY) * Math.min(1, delta * 3);
    camera.position.x = Math.sin(time * 0.2) * 0.3;
    camera.lookAt(0, this.lookY, 0);
    renderer.render(scene, camera);
  }

  private static hop(time: number): number {
    if (time <= 0) return 0;
    const isToss = time >= CookPot.TOSS_START;
    const share = isToss
      ? Math.min(1, (time - CookPot.TOSS_START) / CookPot.TOSS_TIME)
      : (time % CookPot.HOP_TIME) / CookPot.HOP_TIME;
    const height = isToss ? CookPot.TOSS_HEIGHT : CookPot.HOP_HEIGHT;
    return 4 * share * (1 - share) * height;
  }

  private static shade(model: THREE.Object3D): void {
    model.traverse((child) => {
      if (child instanceof THREE.Mesh) child.receiveShadow = true;
    });
  }

  private updateItems(time: number, delta: number, isCooking: boolean): void {
    for (const food of this.foods.value) food.w = 0;
    this.items.children.forEach((item, i) => {
      const baseY = Number(item.userData.baseY);
      const bob = Math.sin(time * 1.7 + i * 2.1) * 0.014;
      const offset = isCooking
        ? this.cookOffset(item, i, delta)
        : this.floatOffset(item, time);
      item.position.y = baseY + bob + offset;
      this.foods.value[i]?.set(
        item.position.x,
        item.position.z,
        CookPot.ITEM_REACH,
        Math.max(0, 1 - Math.abs(offset) / CookPot.ITEM_REACH),
      );
    });
  }

  private floatOffset(item: THREE.Object3D, time: number): number {
    const landing = this.landings.get(Number(item.userData.spot));
    if (landing === undefined) return 0;
    const age = time - landing;
    if (age < 0) {
      const fallen = Math.max(0, 1 + age / CookPot.FALL_TIME);
      return CookPot.DROP_HEIGHT * (1 - fallen * fallen);
    }
    return -Math.sin(age * 9) * Math.exp(-age * 3.2) * CookPot.DIP_DEPTH;
  }

  private cookOffset(
    item: THREE.Object3D,
    index: number,
    delta: number,
  ): number {
    const time = this.cookTime - index * CookPot.HOP_LAG;
    const sunk = time - CookPot.TOSS_START - CookPot.TOSS_TIME;
    if (sunk <= 0) {
      item.rotation.x += delta * (index % 2 ? 2.4 : -2.4);
      item.rotation.y += delta * (1.6 + index * 0.5);
      return CookPot.hop(time);
    }
    if (index >= this.sunkCount) {
      this.sunkCount = index + 1;
      this.splash(item.position.x, item.position.z, this.now);
    }
    return -Math.min(0.6, sunk * CookPot.SINK_SPEED);
  }

  private updateBowl(delta: number, isCooking: boolean): void {
    const { bowl } = this;
    if (!bowl) return;
    const isHopping = isCooking && !this.dish;
    const lift = isHopping ? CookPot.hop(this.cookTime) * CookPot.BOWL_LIFT : 0;
    bowl.position.y = isHopping
      ? lift
      : bowl.position.y * Math.max(0, 1 - delta * 12);
    bowl.rotation.z = Math.sin(this.cookTime * 9) * bowl.position.y * 0.3;
  }

  private updateCook(delta: number, isCooking: boolean): void {
    if (isCooking && !this.dish && this.onDone) {
      this.cookTime += delta;
      this.flash = Math.max(
        0,
        0.35 - Math.abs(this.cookTime - CookPot.COOK_TIME) * 1.4,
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
