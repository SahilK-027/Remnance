import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import {
  SHRINE_EFFECTS,
  SHRINE_HALL,
  SHRINE_RENDER_ORDER,
} from '../../../Config/shrines';
import surfaceBump from '../../../Shaders/Chunks/surfaceBump.glsl';
import surfaceNoise from '../../../Shaders/Chunks/surfaceNoise.glsl';
import bakedShadow from '../../../Shaders/Patches/BakedShadow/fragment.glsl';
import boneFragment from '../../../Shaders/Patches/Bone/fragment.glsl';
import boneFragmentPars from '../../../Shaders/Patches/Bone/fragmentPars.glsl';
import boneVertex from '../../../Shaders/Patches/Bone/vertex.glsl';
import boneVertexPars from '../../../Shaders/Patches/Bone/vertexPars.glsl';
import lavaEmissive from '../../../Shaders/Patches/Lava/emissive.glsl';
import lavaFall from '../../../Shaders/Patches/Lava/fall.glsl';
import lavaFragmentPars from '../../../Shaders/Patches/Lava/fragmentPars.glsl';
import lavaGlow from '../../../Shaders/Patches/Lava/glow.glsl';
import lavaVertex from '../../../Shaders/Patches/Lava/vertex.glsl';
import lavaVertexPars from '../../../Shaders/Patches/Lava/vertexPars.glsl';
import poisonEmissive from '../../../Shaders/Patches/Poison/emissive.glsl';
import poisonFragmentPars from '../../../Shaders/Patches/Poison/fragmentPars.glsl';
import poisonVertex from '../../../Shaders/Patches/Poison/vertex.glsl';
import poisonVertexPars from '../../../Shaders/Patches/Poison/vertexPars.glsl';
import hueEmissive from '../../../Shaders/Patches/ShrineHue/emissive.glsl';
import hueFragmentPars from '../../../Shaders/Patches/ShrineHue/fragmentPars.glsl';
import hueMap from '../../../Shaders/Patches/ShrineHue/map.glsl';
import type {
  ShrineFluid,
  ShrineGreen,
  ShrineHallLayout,
  ShrineHallSetup,
  ShrineHueShift,
  ShrinePropName,
  ShrineShaft,
  ShrineShapes,
  ShrineSurface,
  ShrineTextures,
  ShrineTheme,
  ShrineTrial,
  ShrineTrialHost,
} from '../../../Types/shrines';
import type Physics from '../../Core/Physics/Physics';
import { meshesOf } from '../../Utils/gltf';
import { nextFrame } from '../../Utils/nextFrame';
import { extendShader } from '../../Utils/shaderPatch';
import { appendTrimesh } from '../../Utils/trimesh';
import FluidVeil from '../FluidVeil';
import PoisonEffects from './PoisonEffects';
import RewardTerminal from './Reward/RewardTerminal';
import ShrineEffects from './ShrineEffects';

export default class ShrineHall implements ShrineTrialHost {
  private static readonly MIRROR = { wide: 3, high: 4 }; // a filtered mirror's sides, in cube sides
  private static readonly SURFACES: Readonly<Record<string, ShrineSurface>> = {
    m_floor: 'floor',
    m_bay: 'bay',
    m_wall: 'wall',
    m_trim: 'trim',
    m_relief: 'relief',
    m_runner: 'runner',
    m_crystal: 'crystal',
    m_landing: 'landing',
    m_veil: 'veil',
    m_screen: 'screen',
    m_flame: 'flame',
    m_ramp: 'ramp',
    m_dragon_stone: 'bone',
    m_grass: 'foliage',
    m_root: 'foliage',
    m_ivy: 'ivy',
    m_mould: 'mould',
    m_frond: 'foliage',
  };
  private static readonly HIDDEN: ShrineSurface = 'ramp'; // slopes over stairs in the models, never drawn or solid
  private static readonly FLUID_MATERIAL = 'm_fluid'; // water or lava, as the layout says
  private static readonly HUED: readonly ShrineSurface[] = [
    'wall',
    'trim',
    'relief',
    'runner',
  ];
  private static readonly PROP_NAMES: readonly ShrinePropName[] = [
    'terminal',
    'reward_sanctum',
    'exit_portal',
    'brazier',
    'fire_stand',
    'lantern',
  ];
  private static readonly PORTAL_PROP: ShrinePropName = 'exit_portal'; // its veil is the exit doorway, not a shield
  private static readonly LANTERN_PROP: ShrinePropName = 'lantern'; // its flame mesh marks a small caged flame
  private static readonly BAKED_SHADOW = {
    value: SHRINE_HALL.shadow.bakedStrength,
  };
  private static readonly FLAT = 0.001; // height a lava triangle may span and still pool; the rest pour
  private static readonly POUR_LIFT = 0.05; // above the lowest pour vertex that still counts as where it lands
  private static readonly FLUID_TIME = { value: 0 };
  private static readonly EXIT_MARKER = 'exit_door';
  private static readonly REWARD_MARKER = 'prop_reward_sanctum';
  private static readonly WALK_FLAGS = RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES; // merges block seams so Inyo glides over them instead of catching triangle edges
  private static readonly SPOT_OVERSAMPLE = 12; // the moat plane runs on under the floor slabs: sample wide, keep the open ones
  private static readonly COVER_REACH = 6;
  private static readonly COVER_GAP = 0.05; // how far over the moat a cover ray stops short
  private static readonly HINGE_AXIS = new THREE.Vector3(1, 0, 0); // the drawbridge leaf swings about its local x
  private static readonly REWARD_PROP: ShrinePropName = 'terminal'; // the sanctum's terminal mount, which the reward terminal stands in for
  private static readonly MOUNT_SUFFIX = '_mount'; // an empty named <prop>_mount inside a prop places that prop on it

  private readonly physics: Physics;
  private readonly layout: ShrineHallLayout;
  private readonly localPoint: THREE.Vector3;
  private readonly shadowLift: THREE.Vector3; // key light offset from the spot it shadows
  private readonly shells: Map<ShrineSurface, THREE.Mesh>; // the hall's own mesh per surface, trials build on them
  private readonly decorCopies: Map<THREE.Material, THREE.Material>; // one copy per model material, shared by every mesh using it
  private readonly decor: THREE.Material[]; // copies of the model's own materials for surfaces the hall has no look for
  private readonly poolBox: THREE.Box3;
  private readonly frustum: THREE.Frustum;
  private readonly viewProjection: THREE.Matrix4;
  private readonly materials: Map<ShrineSurface, THREE.Material>; // hall shell, lit by the baked lightmap
  private readonly lavaFall: THREE.MeshStandardMaterial | null; // the pours, falling instead of pooling, null in a hall without lava
  private readonly lavaSplash: GLTF | null;
  private readonly lavaGlow: THREE.MeshStandardMaterial[]; // additive layer over the pool and the pours, brightening the hottest melt, empty without lava
  private readonly propMaterials: Map<ShrineSurface, THREE.Material>; // instanced props, no second UV set
  private readonly geometries: THREE.BufferGeometry[];
  private readonly markers: Map<string, THREE.Matrix4>;
  private readonly hemisphere: THREE.HemisphereLight;
  private readonly theme: ShrineTheme;
  private readonly key: THREE.DirectionalLight; // soft overhead light so normal maps read under the flat lightmap
  private readonly effects: ShrineEffects;
  private readonly casters: THREE.Object3D[];
  private readonly lamps: THREE.PointLight[];
  private reflection: THREE.WebGLRenderTarget | null; // prefiltered capture of the hall the stone reflects
  private readonly flamePoints: THREE.Vector3[]; // hall-local flame bases, where the fire billboards stand
  private elapsed: number;
  private readonly shapes: ShrineShapes;
  private readonly colliderVertices: number[];
  private readonly colliderIndices: number[];
  private readonly barrierVertices: number[];
  private readonly barrierIndices: number[];
  private readonly shieldVertices: number[];
  private readonly shieldIndices: number[];
  private shieldHandle: number | null;
  private shieldShape: { vertices: Float32Array; indices: Uint32Array } | null; // kept so the shield can rise again
  private shieldMesh: THREE.InstancedMesh | null;
  private shieldBreak: number;
  private isShieldBreaking: boolean;
  private readonly terminalModel: GLTF;
  private readonly rewardScreen: THREE.ShaderMaterial;
  private readonly extraScreens: THREE.ShaderMaterial[]; // of terminals the trial placed
  private readonly rewardFoot: THREE.Vector3;
  private readonly exitPoint: THREE.Vector3;
  private readonly barrierHandles: number[];
  private readonly hazards: THREE.Box3[]; // hall-local lava or poison surfaces, flat at their level
  private readonly veil: FluidVeil | null;
  private readonly hazardPoint: THREE.Vector3;
  private fluidBox: THREE.Box3 | null;
  private readonly poison: PoisonEffects | null;
  private readonly bulbs: THREE.Box3[]; // hall-local crystal bulbs, each gets a soft glow
  private poisonSpots: THREE.Vector3[]; // hall-local spots on the moat the poison effects rise from
  private readonly textures: ShrineTextures;
  private readonly bakedMaterials: Map<
    THREE.Texture,
    Map<ShrineSurface, THREE.Material>
  >; // hall looks under other lightmaps, by lightmap
  private shellHandle: number | null; // the hall's own collider, which the orbit camera stops in front of
  private body: RAPIER.RigidBody | null;
  private readonly parts: Map<string, THREE.Group>; // named hall nodes kept apart from the shell so they can move, origin on the node
  private readonly leaf: THREE.Group;
  private readonly leafRaised: THREE.Quaternion; // the leaf's pose as modelled
  private readonly leafTurn: THREE.Quaternion;
  private readonly leafVertices: number[]; // leaf collider, in leaf space
  private readonly leafIndices: number[];
  private leafBody: RAPIER.RigidBody | null; // fixed while the leaf is down, ground rays only see fixed bodies
  private leafLowered: number;
  private isLeafLowering: boolean;

  public readonly group: THREE.Group;
  public readonly meshes: THREE.Mesh[];
  public readonly screen: THREE.ShaderMaterial;
  public readonly shafts: readonly ShrineShaft[];
  public readonly trial: ShrineTrial | null;
  public readonly region: number;
  public readonly reward: RewardTerminal;

  public constructor(setup: ShrineHallSetup) {
    this.physics = setup.physics;
    this.layout = setup.layout;
    this.region = setup.layout.region;
    this.shafts = setup.layout.shafts?.list ?? [];
    this.localPoint = new THREE.Vector3();
    this.shells = new Map();
    this.decor = [];
    this.decorCopies = new Map();
    this.poolBox = new THREE.Box3();
    this.frustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.theme = setup.theme;
    this.effects = new ShrineEffects(
      setup.noise,
      setup.lightShafts,
      this.shafts,
      setup.theme,
    );
    const screen = this.effects.materials.get('screen');
    if (!screen) throw new Error('The shrine hall needs a terminal screen');
    this.screen = screen;
    const { fluid } = setup.layout;
    const isLava = fluid === 'lava';
    this.materials = ShrineHall.createMaterials(
      setup.textures,
      setup.theme,
      setup.layout.lightmapScale,
      fluid,
    );
    this.propMaterials = ShrineHall.createMaterials(
      setup.textures,
      setup.theme,
      null,
      fluid,
    );
    if (setup.greens)
      for (const [surface, map] of Object.entries(setup.greens) as [
        ShrineGreen,
        THREE.Texture,
      ][])
        this.materials.set(surface, ShrineHall.createGreen(map));
    for (const material of this.propMaterials.values())
      material.side = THREE.DoubleSide;
    this.lavaSplash = setup.lavaSplash;
    this.lavaFall = isLava ? ShrineHall.createLava(lavaFall) : null;
    this.lavaGlow = isLava
      ? [
          ShrineHall.createLava(lavaEmissive, true),
          ShrineHall.createLava(lavaFall, true),
        ]
      : [];
    if (this.lavaFall) this.decor.push(this.lavaFall);
    this.decor.push(...this.lavaGlow);
    this.key = new THREE.DirectionalLight();
    this.lamps = [];
    this.reflection = null;
    this.flamePoints = [];
    this.bulbs = [];
    this.elapsed = 0;
    this.geometries = [];
    this.markers = new Map();
    this.hemisphere = new THREE.HemisphereLight();
    this.shapes = setup.shapes;
    this.colliderVertices = [];
    this.colliderIndices = [];
    this.barrierVertices = [];
    this.barrierIndices = [];
    this.barrierHandles = [];
    this.shellHandle = null;
    this.hazards = [];
    this.hazardPoint = new THREE.Vector3();
    this.fluidBox = null;
    this.poisonSpots = [];
    const { moatSpots, poolSpots, maxPools } = SHRINE_EFFECTS.poisonSurface;
    const { poison, lava } = SHRINE_EFFECTS;
    this.veil =
      fluid === 'poison'
        ? new FluidVeil(poison.body, poison.deep, SHRINE_EFFECTS.fluidVeil)
        : isLava
          ? new FluidVeil(lava.warm, lava.deep, SHRINE_EFFECTS.fluidVeil)
          : null;
    this.poison =
      fluid === 'poison'
        ? new PoisonEffects(moatSpots + poolSpots * maxPools)
        : null;
    this.textures = setup.textures;
    this.bakedMaterials = new Map();
    this.shieldVertices = [];
    this.shieldIndices = [];
    this.shieldHandle = null;
    this.shieldShape = null;
    this.shieldMesh = null;
    this.shieldBreak = 0;
    this.isShieldBreaking = false;
    this.body = null;
    this.parts = new Map();
    this.leaf = new THREE.Group();
    this.leafRaised = new THREE.Quaternion();
    this.leafTurn = new THREE.Quaternion();
    this.leafVertices = [];
    this.leafIndices = [];
    this.leafBody = null;
    this.leafLowered = 0;
    this.isLeafLowering = false;
    this.rewardFoot = new THREE.Vector3();
    this.exitPoint = new THREE.Vector3();
    this.group = new THREE.Group();
    this.shadowLift = new THREE.Vector3();
    this.meshes = [];

    this.setEffectMaterials();
    this.setGroup();
    this.setShell(setup.hall, setup.pool);
    this.setProps(setup.hall, setup.props);
    this.terminalModel = setup.props.terminal;
    this.extraScreens = [];
    this.rewardScreen = this.setRewardTerminal();
    this.setColliders();
    this.setLight();
    this.trial = setup.trial ? setup.trial(this) : null;
    this.reward = new RewardTerminal({
      parent: this.group,
      foot: this.rewardFoot,
      screen: this.rewardScreen,
      screens: setup.rewardScreens,
      colors: setup.theme.reward,
    });
    this.trial?.events.on('solved', this.handleSolved);
    this.effects.addFlames(this.flamePoints);
    this.effects.addBulbGlows(this.bulbs);
    const bounds = this.shellBounds();
    this.effects.addMotes(bounds);
    this.setShadow(bounds);
    if (this.poison) this.group.add(this.poison.group);
    this.group.add(
      ...(this.veil ? [this.veil.mesh] : []),
      this.hemisphere,
      this.key,
      this.key.target,
      this.effects.group,
    );
    this.casters = [];
    this.group.traverse((object) => {
      if (object.castShadow) this.casters.push(object);
    });
    setup.scene.add(this.group);
  }

  public get isMolten(): boolean {
    return this.lavaSplash !== null;
  }

  public get castsPropShadows(): boolean {
    return this.casters.some((object) => object.castShadow);
  }

  public set castsPropShadows(casts: boolean) {
    for (const object of this.casters) object.castShadow = casts;
  }

  public get castsShadows(): boolean {
    return this.key.castShadow;
  }

  public set castsShadows(casts: boolean) {
    this.key.castShadow = casts;
  }

  public get waterLevel(): number | null {
    return this.poolBox.isEmpty() ? null : this.effects.mirror.level;
  }

  public marker(name: string, position: THREE.Vector3): number {
    const matrix = this.markers.get(name);
    if (!matrix) throw new Error(`Shrine hall marker "${name}" is missing`);
    position.setFromMatrixPosition(matrix);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(matrix);
    return Math.atan2(forward.x, forward.z);
  }

  public setSolid(): void {
    const world = this.physics.world;
    if (!world || !this.body || this.shellHandle !== null) return;
    const shell = world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(this.colliderVertices),
        new Uint32Array(this.colliderIndices),
        ShrineHall.WALK_FLAGS,
      ),
      this.body,
    );
    this.shellHandle = shell.handle;
    this.physics.cameraBlockers.add(shell.handle);
    this.colliderVertices.length = 0;
    this.colliderIndices.length = 0;
    if (!this.poison) return;
    this.poisonSpots = this.openSpots(
      this.poisonSpots,
      SHRINE_EFFECTS.poisonSurface.moatSpots,
    );
    this.placePoison();
  }

  public blankReflection(renderer: THREE.WebGLRenderer): void {
    const { size, near, far } = SHRINE_HALL.reflection;
    const generator = new THREE.PMREMGenerator(renderer);
    this.setReflection(
      generator.fromScene(new THREE.Scene(), 0, near, far, { size }),
      0,
    );
    generator.dispose();
  }

  public pretendReflection(): void {
    const { size } = SHRINE_HALL.reflection;
    const target = new THREE.WebGLRenderTarget(
      ShrineHall.MIRROR.wide * size,
      ShrineHall.MIRROR.high * size,
      { type: THREE.HalfFloatType },
    );
    target.texture.mapping = THREE.CubeUVReflectionMapping;
    this.setReflection(target, 0);
  }

  public async captureReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    isStopped: () => boolean,
  ): Promise<void> {
    const { size, height, near, far } = SHRINE_HALL.reflection;
    const cubeTarget = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.HalfFloatType,
    });
    const cubeCamera = new THREE.CubeCamera(near, far, cubeTarget);
    cubeCamera.position.set(0, height, 0);
    this.group.add(cubeCamera);
    cubeCamera.updateMatrixWorld(true);
    cubeCamera.coordinateSystem = renderer.coordinateSystem;
    cubeCamera.updateCoordinateSystem();
    for (const [face, camera] of cubeCamera.children.entries()) {
      if (!(camera instanceof THREE.Camera)) continue;
      this.drawFace(renderer, scene, camera, cubeTarget, face);
      await nextFrame();
      if (isStopped()) break;
    }
    this.trial?.onReflected?.();
    cubeCamera.removeFromParent();
    if (isStopped()) {
      cubeTarget.dispose();
      return;
    }
    const generator = new THREE.PMREMGenerator(renderer);
    this.setReflection(generator.fromCubemap(cubeTarget.texture), 1);
    generator.dispose();
    cubeTarget.dispose();
  }

  public prepareRender(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
  ): void {
    if (!this.isPoolInView(camera)) return;
    this.effects.mirror.render(renderer, scene, camera);
    this.effects.refraction.render(renderer, scene, camera);
  }

  public keepOffPool(foam: THREE.Object3D): void {
    this.effects.mirror.hide(foam);
    this.effects.refraction.hide(foam);
  }

  public deflected(point: THREE.Vector3, collider: number): void {
    if (collider === this.shieldHandle) this.effects.shieldImpact(point);
  }

  public isInHazard(feet: THREE.Vector3): boolean {
    const local = this.toLocal(feet);
    return this.hazards.some(
      (box) =>
        local.y < box.min.y + SHRINE_HALL.hazard.depth &&
        local.x > box.min.x &&
        local.x < box.max.x &&
        local.z > box.min.z &&
        local.z < box.max.z,
    );
  }

  public viewFrom(eye: THREE.Vector3, delta: number): void {
    if (!this.veil) return;
    const box = this.fluidBox;
    const local = this.toLocal(eye);
    const isOver =
      box !== null &&
      local.x > box.min.x &&
      local.x < box.max.x &&
      local.z > box.min.z &&
      local.z < box.max.z;
    this.veil.update(isOver ? box.max.y - local.y : 0, delta);
  }

  public wake(): void {
    this.trial?.settle();
    this.breakShield(true);
    this.setLeaf(1);
    this.reward.setState('spent');
  }

  public isAtExit(feet: THREE.Vector3): boolean {
    const door = this.markers.get(ShrineHall.EXIT_MARKER);
    if (!door) return false;
    this.exitPoint.setFromMatrixPosition(door);
    const dx = feet.x - this.exitPoint.x;
    const dz = feet.z - this.exitPoint.z;
    const reach = SHRINE_HALL.exitReach;
    return dx * dx + dz * dz < reach * reach;
  }

  public breakShield(isInstant: boolean): void {
    this.dropShieldCollider();
    this.isShieldBreaking = !isInstant;
    if (isInstant) this.setShieldBreak(1);
  }

  public raiseShield(): void {
    this.isShieldBreaking = false;
    this.setShieldBreak(0);
    this.isLeafLowering = false;
    this.setLeaf(0);
    const world = this.physics.world;
    const shape = this.shieldShape;
    if (!world || !shape || this.shieldHandle !== null) return;
    this.shieldHandle = this.addBarrierShape(
      world,
      shape.vertices,
      shape.indices,
    );
  }

  public nearestHazard(
    world: THREE.Vector3,
    target: THREE.Vector3,
  ): THREE.Vector3 | null {
    const local = this.toLocal(world);
    let best = Infinity;
    for (const box of this.hazards) {
      box.clampPoint(local, this.hazardPoint);
      const distance = this.hazardPoint.distanceToSquared(local);
      if (distance >= best) continue;
      best = distance;
      target.copy(this.hazardPoint);
    }
    if (best === Infinity) return null;
    return target.add(this.group.position);
  }

  public toLocal(world: THREE.Vector3): THREE.Vector3 {
    return this.localPoint.copy(world).sub(this.group.position);
  }

  public part(name: string): THREE.Group | null {
    return this.parts.get(name) ?? null;
  }

  public placeTerminal(foot: THREE.Vector3, yaw: number): THREE.ShaderMaterial {
    const world = new THREE.Matrix4()
      .makeRotationY(yaw)
      .setPosition(foot)
      .premultiply(this.group.matrixWorld);
    const screen = this.addTerminal(world);
    this.extraScreens.push(screen);
    return screen;
  }

  public separateMaterials(
    parts: readonly THREE.Group[],
  ): readonly THREE.Material[] {
    const copies = new Map<THREE.Material, THREE.Material>();
    for (const mesh of this.meshes) {
      const { material } = mesh;
      if (Array.isArray(material)) continue;
      if (!parts.some((part) => part === mesh.parent)) continue;
      const copy = copies.get(material) ?? material.clone();
      copies.set(material, copy);
      mesh.material = copy;
    }
    this.decor.push(...copies.values());
    return [...copies.values()];
  }

  public shell(surface: ShrineSurface): THREE.Mesh | null {
    return this.shells.get(surface) ?? null;
  }

  public addCollider(
    collider: RAPIER.ColliderDesc,
    isCameraBlocker = false,
  ): number {
    const world = this.physics.world;
    if (!world || !this.body) return -1;
    const { handle } = world.createCollider(collider, this.body);
    if (isCameraBlocker) this.physics.cameraBlockers.add(handle);
    return handle;
  }

  public removeCollider(handle: number): void {
    this.physics.cameraBlockers.delete(handle);
    const world = this.physics.world;
    const collider = world?.getCollider(handle);
    if (world && collider) world.removeCollider(collider, false);
  }

  public moveCollider(handle: number, x: number, y: number, z: number): void {
    this.physics.world
      ?.getCollider(handle)
      .setTranslationWrtParent({ x, y, z });
  }

  public addHazard(box: THREE.Box3): void {
    this.hazards.push(box);
    this.placePoison();
  }

  public removeHazard(box: THREE.Box3): void {
    const index = this.hazards.indexOf(box);
    if (index >= 0) this.hazards.splice(index, 1);
    this.placePoison();
  }

  public bakedMaterial(
    source: THREE.Mesh,
    lightmap: THREE.Texture,
    lightmapScale: number,
  ): THREE.Material {
    let materials = this.bakedMaterials.get(lightmap);
    if (!materials) {
      materials = ShrineHall.createMaterials(
        { ...this.textures, lightmap },
        this.theme,
        lightmapScale,
        this.layout.fluid,
      );
      this.bakedMaterials.set(lightmap, materials);
    }
    const surface = ShrineHall.surfaceOf(source, this.layout.fluid);
    return this.materialFor(surface, source, materials);
  }

  public shadeBakedLight(material: THREE.MeshStandardMaterial): void {
    ShrineHall.applyBakedShadow(material);
  }

  public update(delta: number, feet: THREE.Vector3 | null): void {
    this.elapsed += delta;
    ShrineHall.FLUID_TIME.value = this.elapsed;
    if (feet) this.followShadow(feet);
    if (this.isShieldBreaking) {
      const amount = this.shieldBreak + delta / SHRINE_EFFECTS.shield.breakTime;
      this.setShieldBreak(Math.min(amount, 1));
      if (amount >= 1) this.isShieldBreaking = false;
    }
    if (this.isLeafLowering) this.lowerLeaf(delta);
    this.trial?.update(feet ? this.toLocal(feet) : null, delta);
    this.reward.update(delta);
    this.effects.update(delta);
    this.poison?.update(delta);
    const { speed, depth } = SHRINE_EFFECTS.glyphPulse;
    const glow =
      SHRINE_HALL.trimGlow *
      (1 - depth * 0.5 + depth * 0.5 * Math.sin(this.elapsed * speed));
    for (const materials of [
      this.materials,
      this.propMaterials,
      ...this.bakedMaterials.values(),
    ]) {
      const trim = materials.get('trim');
      if (trim instanceof THREE.MeshStandardMaterial)
        trim.emissiveIntensity = glow;
    }
  }

  public destroy(): void {
    this.trial?.events.off('solved', this.handleSolved);
    this.trial?.destroy();
    this.group.removeFromParent();
    this.reward.destroy();
    this.rewardScreen.dispose();
    for (const screen of this.extraScreens) screen.dispose();
    this.effects.destroy();
    this.poison?.destroy();
    this.veil?.destroy();
    this.key.dispose();
    for (const lamp of this.lamps) lamp.dispose();
    this.reflection?.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    const effectMaterials = new Set<THREE.Material>(
      this.effects.materials.values(),
    );
    for (const materials of [
      this.materials,
      this.propMaterials,
      ...this.bakedMaterials.values(),
    ]) {
      for (const material of materials.values()) {
        if (!effectMaterials.has(material)) material.dispose();
      }
    }
    for (const material of this.decor) material.dispose();
    for (const mesh of this.meshes) {
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    this.hemisphere.dispose();
    for (const handle of this.barrierHandles) {
      this.physics.deflectingColliders.delete(handle);
      this.physics.cameraBlockers.delete(handle);
    }
    if (this.shellHandle !== null)
      this.physics.cameraBlockers.delete(this.shellHandle);
    if (this.body) this.physics.world?.removeRigidBody(this.body);
    this.body = null;
    if (this.leafBody) this.physics.world?.removeRigidBody(this.leafBody);
    this.leafBody = null;
  }

  private readonly handleSolved = (): void => {
    this.breakShield(false);
    this.isLeafLowering = this.leaf.children.length > 0;
    this.reward.setState('active');
  };

  private drawFace(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    target: THREE.WebGLCubeRenderTarget,
    face: number,
  ): void {
    const previous = renderer.getRenderTarget();
    const shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = face === 0;
    this.effects.group.visible = false;
    renderer.setRenderTarget(target, face);
    renderer.render(scene, camera);
    renderer.setRenderTarget(previous);
    this.effects.group.visible = true;
    renderer.shadowMap.autoUpdate = shadowAuto;
  }

  private setReflection(
    reflection: THREE.WebGLRenderTarget,
    strength: number,
  ): void {
    const intensity = SHRINE_HALL.reflection.intensity * strength;
    const marble = SHRINE_HALL.marble.reflection * strength;
    this.reflection?.dispose();
    this.reflection = reflection;
    for (const materials of [
      this.materials,
      this.propMaterials,
      ...this.bakedMaterials.values(),
    ]) {
      for (const material of materials.values()) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        material.envMap = this.reflection.texture;
        material.envMapIntensity = intensity;
        material.needsUpdate = true;
      }
      for (const surface of ['floor', 'bay'] as const) {
        const slab = materials.get(surface);
        if (slab instanceof THREE.MeshStandardMaterial)
          slab.envMapIntensity = marble;
      }
    }
    for (const material of this.decor) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      material.envMap = this.reflection.texture;
      material.envMapIntensity = intensity;
      material.needsUpdate = true;
    }
    for (const material of this.trial?.reflective ?? []) {
      material.envMap = this.reflection.texture;
      material.envMapIntensity = marble;
      material.needsUpdate = true;
    }
  }

  private setRewardTerminal(): THREE.ShaderMaterial {
    const sanctum = this.markers.get(ShrineHall.REWARD_MARKER);
    if (!sanctum) throw new Error('The shrine hall needs a reward sanctum');
    const world = sanctum
      .clone()
      .multiply(
        new THREE.Matrix4().makeTranslation(0, SHRINE_HALL.reward.lift, 0),
      );
    this.rewardFoot
      .setFromMatrixPosition(world)
      .applyMatrix4(this.group.matrixWorld.clone().invert());
    return this.addTerminal(world);
  }

  private addTerminal(world: THREE.Matrix4): THREE.ShaderMaterial {
    const screen = this.screen.clone();
    screen.uniforms.uTime = this.screen.uniforms.uTime ?? { value: 0 };
    const local = this.group.matrixWorld.clone().invert().multiply(world);
    for (const part of meshesOf(this.terminalModel)) {
      const surface = ShrineHall.surfaceOf(part, this.layout.fluid, 'terminal');
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
      this.geometries.push(geometry);
      if (this.isSolid(surface)) this.addTrimesh(geometry, world);
      const mesh = new THREE.Mesh(
        geometry,
        surface === 'screen'
          ? screen
          : this.materialFor(surface, part, this.propMaterials),
      );
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(local);
      mesh.receiveShadow = true;
      mesh.castShadow = this.isSolid(surface);
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
    return screen;
  }

  private setShieldBreak(amount: number): void {
    this.shieldBreak = amount;
    this.effects.setShieldBreak(amount);
    if (this.shieldMesh) this.shieldMesh.visible = amount < 1;
  }

  private dropShieldCollider(): void {
    const handle = this.shieldHandle;
    const world = this.physics.world;
    if (handle === null || !world) return;
    const collider = world.getCollider(handle);
    world.removeCollider(collider, false);
    this.physics.deflectingColliders.delete(handle);
    this.physics.cameraBlockers.delete(handle);
    const index = this.barrierHandles.indexOf(handle);
    if (index >= 0) this.barrierHandles.splice(index, 1);
    this.shieldHandle = null;
  }

  private followShadow(feet: THREE.Vector3): void {
    const { mapSize, reach } = SHRINE_HALL.shadow;
    const texel = (reach * 2) / mapSize;
    const local = this.toLocal(feet);
    const target = this.key.target.position;
    target.set(
      Math.round(local.x / texel) * texel,
      target.y,
      Math.round(local.z / texel) * texel,
    );
    this.key.position.copy(target).add(this.shadowLift);
  }

  private static createMaterials(
    textures: ShrineTextures,
    theme: ShrineTheme,
    lightmapScale: number | null,
    fluid: ShrineFluid,
  ): Map<ShrineSurface, THREE.Material> {
    const { normalScale, trimGlow, crystalGlow, flameColor } = SHRINE_HALL;
    const { placeholders } = theme;
    const normal = new THREE.Vector2(normalScale, normalScale);
    textures.lightmap.channel = 1;
    for (const texture of Object.values(textures) as THREE.Texture[])
      texture.anisotropy = SHRINE_HALL.anisotropy;
    const light =
      lightmapScale === null
        ? {}
        : {
            lightMap: textures.lightmap,
            lightMapIntensity: lightmapScale * Math.PI,
          };
    const { stone } = SHRINE_HALL.roughness;
    const { marble } = SHRINE_HALL;
    const slab = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        roughness: marble.roughness,
        color: theme.marbleTint,
        map: textures.slabAlbedo,
        normalMap: textures.slabNormal,
        normalScale: normal,
        ...light,
      });
    const placeholder = (color: number): THREE.MeshBasicMaterial =>
      new THREE.MeshBasicMaterial({ color });
    const materials = new Map<ShrineSurface, THREE.Material>([
      ['floor', slab()],
      ['bay', slab()],
      [
        'wall',
        new THREE.MeshStandardMaterial({
          map: textures.wallAlbedo,
          roughness: stone,
          ...light,
        }),
      ],
      [
        'trim',
        new THREE.MeshStandardMaterial({
          roughness: stone,
          map: textures.trimAlbedo,
          emissiveMap: textures.trimEmissive,
          emissive: 0xffffff,
          emissiveIntensity: trimGlow,
          ...light,
        }),
      ],
      [
        'relief',
        new THREE.MeshStandardMaterial({
          roughness: stone,
          map: textures.reliefAlbedo,
          normalMap: textures.reliefNormal,
          normalScale: normal,
          ...light,
        }),
      ],
      [
        'runner',
        new THREE.MeshStandardMaterial({
          roughness: stone,
          map: textures.runnerAlbedo,
          normalMap: textures.runnerNormal,
          normalScale: normal,
          ...light,
        }),
      ],
      [
        'crystal',
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(theme.crystal).multiplyScalar(crystalGlow),
          toneMapped: false,
        }),
      ],
      ['water', placeholder(placeholders.water)],
      ['landing', placeholder(placeholders.landing)],
      [
        'veil',
        new THREE.MeshBasicMaterial({
          color: placeholders.veil,
          transparent: true,
          opacity: SHRINE_HALL.veilOpacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ],
      ['screen', placeholder(placeholders.screen)],
      ['flame', placeholder(flameColor)],
    ]);
    if (fluid === 'poison') materials.set('poison', ShrineHall.createPoison());
    if (fluid === 'lava') {
      materials.set('lava', ShrineHall.createLava(lavaEmissive));
      materials.set('bone', ShrineHall.createBone());
    }
    for (const material of materials.values()) {
      if (!(material instanceof THREE.MeshStandardMaterial)) continue;
      if (material.lightMap) ShrineHall.applyBakedShadow(material);
    }
    const { hue } = theme;
    if (hue)
      for (const surface of ShrineHall.HUED) {
        const material = materials.get(surface);
        if (material) ShrineHall.applyHue(material, hue);
      }
    return materials;
  }

  private static createGreen(map: THREE.Texture): THREE.MeshLambertMaterial {
    return new THREE.MeshLambertMaterial({
      map,
      vertexColors: true,
      alphaTest: SHRINE_HALL.greensAlphaTest,
      side: THREE.DoubleSide,
    });
  }

  private static createBone(): THREE.MeshStandardMaterial {
    const { bone } = SHRINE_HALL;
    const material = new THREE.MeshStandardMaterial({
      color: bone.color,
      roughness: bone.roughness,
    });
    extendShader(material, 'shrineBone', (shader) => {
      Object.assign(shader.uniforms, {
        uBoneUnder: { value: bone.under },
        uBoneGlow: { value: bone.glow },
        uBoneStain: { value: bone.stain },
      });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${boneVertexPars}\nvoid main() {`)
        .replace('#include <beginnormal_vertex>', boneVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${boneFragmentPars}\nvoid main() {`)
        .replace('#include <emissivemap_fragment>', boneFragment);
    });
    return material;
  }

  private static createLava(
    body: string,
    isGlow = false,
  ): THREE.MeshStandardMaterial {
    const lava = SHRINE_EFFECTS.lava;
    const colors = ShrineEffects.lavaColors();
    const material = new THREE.MeshStandardMaterial({
      roughness: SHRINE_HALL.roughness.stone,
      toneMapped: false,
      ...(isGlow
        ? {
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }
        : {}),
    });
    const fragment = isGlow ? `${body}\n${lavaGlow}` : body;
    extendShader(
      material,
      `${body === lavaFall ? 'shrineLavaFall' : 'shrineLava'}${isGlow ? 'Glow' : ''}`,
      (shader) => {
        Object.assign(shader.uniforms, {
          uLavaTime: ShrineHall.FLUID_TIME,
          uLavaCell: { value: lava.cell },
          uLavaCrust: { value: lava.crust },
          uLavaFlow: { value: lava.flow },
          uLavaBoil: { value: lava.boil },
          uLavaGlowCut: { value: lava.glowCut },
          uLavaGlowGain: { value: lava.glowGain },
          uLavaFall: { value: lava.fall },
          uLavaRelief: { value: lava.relief },
          uLavaRock: { value: new THREE.Color(lava.rock) },
          uLavaRim: { value: lava.rim },
          uLavaHot: { value: colors.hot },
          uLavaWarm: { value: colors.warm },
          uLavaDeep: { value: colors.deep },
        });
        shader.vertexShader = shader.vertexShader
          .replace('void main() {', `${lavaVertexPars}\nvoid main() {`)
          .replace('#include <worldpos_vertex>', lavaVertex);
        shader.fragmentShader = shader.fragmentShader
          .replace(
            'void main() {',
            `${lavaFragmentPars}\n${surfaceNoise}\n${surfaceBump}\nvoid main() {`,
          )
          .replace('#include <emissivemap_fragment>', fragment);
      },
    );
    return material;
  }

  private static createPoison(): THREE.MeshStandardMaterial {
    const poison = SHRINE_EFFECTS.poison;
    const material = new THREE.MeshStandardMaterial({
      roughness: poison.roughness,
    });
    extendShader(material, 'shrinePoison', (shader) => {
      Object.assign(shader.uniforms, {
        uPoisonTime: ShrineHall.FLUID_TIME,
        uPoisonCell: { value: poison.cell },
        uPoisonFlow: { value: poison.flow },
        uPoisonBoil: { value: poison.boil },
        uPoisonScum: { value: poison.scum },
        uPoisonRoughness: { value: poison.roughness },
        uPoisonScumRoughness: { value: poison.scumRoughness },
        uPoisonRelief: { value: poison.relief },
        uPoisonBlob: { value: poison.blob },
        uPoisonSpecks: { value: poison.specks },
        uPoisonSpeckScale: { value: poison.speckScale },
        uPoisonDeep: { value: new THREE.Color(poison.deep) },
        uPoisonBody: { value: new THREE.Color(poison.body) },
        uPoisonScumColor: { value: new THREE.Color(poison.scumColor) },
        uPoisonGlow: {
          value: new THREE.Color(poison.glow).multiplyScalar(
            poison.glowStrength,
          ),
        },
      });
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', `${poisonVertexPars}\nvoid main() {`)
        .replace('#include <worldpos_vertex>', poisonVertex);
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          `${poisonFragmentPars}\n${surfaceNoise}\n${surfaceBump}\nvoid main() {`,
        )
        .replace('#include <emissivemap_fragment>', poisonEmissive);
    });
    return material;
  }

  private static surfacePoints(
    geometry: THREE.BufferGeometry,
    count: number,
  ): THREE.Vector3[] {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex();
    const corners = index ? index.count : position.count;
    const triangles: THREE.Triangle[] = [];
    const areas: number[] = [];
    let total = 0;
    for (let i = 0; i + 2 < corners; i += 3) {
      const corner = (offset: number): THREE.Vector3 =>
        new THREE.Vector3().fromBufferAttribute(
          position,
          index ? index.getX(i + offset) : i + offset,
        );
      const triangle = new THREE.Triangle(corner(0), corner(1), corner(2));
      total += triangle.getArea();
      triangles.push(triangle);
      areas.push(total);
    }
    const points: THREE.Vector3[] = [];
    for (let n = 0; n < count && total > 0; n++) {
      const pick = Math.random() * total;
      const triangle = triangles[areas.findIndex((area) => area >= pick)];
      if (!triangle) continue;
      let u = Math.random();
      let v = Math.random();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      const point = triangle.a.clone();
      point.addScaledVector(triangle.b.clone().sub(triangle.a), u);
      point.addScaledVector(triangle.c.clone().sub(triangle.a), v);
      points.push(point);
    }
    return points;
  }

  private static bulbsIn(geometry: THREE.BufferGeometry): THREE.Box3[] {
    const position = geometry.getAttribute('position');
    const { reach } = SHRINE_EFFECTS.bulb;
    const point = new THREE.Vector3();
    let bulbs: THREE.Box3[] = [];
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const bulb = new THREE.Box3(point.clone(), point.clone());
      const apart = bulbs.filter((other) => {
        if (other.distanceToPoint(point) > reach) return true;
        bulb.union(other);
        return false;
      });
      apart.push(bulb);
      bulbs = apart;
    }
    return bulbs;
  }

  private static splitPours(geometry: THREE.BufferGeometry): THREE.Vector3[] {
    const position = geometry.getAttribute('position');
    const index = geometry.getIndex()?.array ?? [
      ...Array(position.count).keys(),
    ];
    let level = Number.POSITIVE_INFINITY;
    for (let i = 0; i < position.count; i++)
      level = Math.min(level, position.getY(i));
    const pools: number[] = [];
    const pours: number[] = [];
    const poured = new Set<number>();
    for (let i = 0; i < index.length; i += 3) {
      const corners = [index[i] ?? 0, index[i + 1] ?? 0, index[i + 2] ?? 0];
      const heights = corners.map((corner) => position.getY(corner));
      const isPour =
        Math.max(...heights) - Math.min(...heights) > ShrineHall.FLAT;
      (isPour ? pours : pools).push(...corners);
      if (isPour) for (const corner of corners) poured.add(corner);
    }
    geometry.setIndex([...pools, ...pours]);
    geometry.clearGroups();
    geometry.addGroup(0, pools.length, 0);
    geometry.addGroup(pools.length, pours.length, 1);
    geometry.setAttribute(
      'lavaPour',
      new THREE.BufferAttribute(
        ShrineHall.pourCoordinates(geometry, [...poured]),
        2,
      ),
    );
    return ShrineHall.pourFeet(position, [...poured], level);
  }

  private static pourFeet(
    position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute,
    poured: readonly number[],
    level: number,
  ): THREE.Vector3[] {
    const feet: THREE.Vector3[] = [];
    for (const side of [-1, 1]) {
      const bottom = poured.filter(
        (vertex) =>
          Math.sign(position.getX(vertex)) === side &&
          position.getY(vertex) <= level + ShrineHall.POUR_LIFT,
      );
      if (bottom.length === 0) continue;
      const foot = new THREE.Vector3();
      for (const vertex of bottom)
        foot.add(new THREE.Vector3().fromBufferAttribute(position, vertex));
      feet.push(foot.divideScalar(bottom.length));
    }
    return feet;
  }

  private static pourCoordinates(
    geometry: THREE.BufferGeometry,
    poured: readonly number[],
  ): Float32Array {
    const uv = geometry.getAttribute('uv');
    const coordinates = new Float32Array(uv.count * 2);
    for (const vertex of poured) {
      coordinates[vertex * 2] = uv.getX(vertex) * 2 - 1;
      coordinates[vertex * 2 + 1] = uv.getY(vertex);
    }
    return coordinates;
  }

  private static applyHue(material: THREE.Material, hue: ShrineHueShift): void {
    extendShader(material, 'shrineHue', (shader) => {
      shader.uniforms.uShrineHue = {
        value: new THREE.Vector2(hue.albedo, hue.glow),
      };
      shader.uniforms.uShrineHueBand = {
        value: new THREE.Vector2(...SHRINE_HALL.hueBand),
      };
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${hueFragmentPars}\nvoid main() {`)
        .replace('#include <map_fragment>', hueMap)
        .replace('#include <emissivemap_fragment>', hueEmissive);
    });
  }

  private static poolGeometry(
    pool: THREE.Mesh | undefined,
  ): THREE.BufferGeometry {
    if (!pool) throw new Error('The pool model needs one grid per hall fluid');
    return pool.geometry.clone();
  }

  private static surfaceOf(
    mesh: THREE.Mesh,
    fluid: ShrineFluid,
    prop?: ShrinePropName,
  ): ShrineSurface {
    const material = mesh.material;
    const name = Array.isArray(material) ? '' : material.name;
    if (name === ShrineHall.FLUID_MATERIAL) return fluid;
    const surface = ShrineHall.SURFACES[name] ?? 'decor';
    return surface === 'veil' && prop === ShrineHall.PORTAL_PROP
      ? 'portal'
      : surface;
  }

  private materialFor(
    surface: ShrineSurface,
    source: THREE.Mesh,
    materials: Map<ShrineSurface, THREE.Material>,
  ): THREE.Material {
    const shared = materials.get(surface);
    if (shared) return shared;
    const own = source.material;
    if (Array.isArray(own))
      throw new Error(`Shrine mesh "${source.name}" has several materials`);
    const cached = this.decorCopies.get(own);
    if (cached) return cached;
    const copy = own.clone();
    this.decorCopies.set(own, copy);
    this.decor.push(copy);
    return copy;
  }

  private addLavaGlow(geometry: THREE.BufferGeometry): void {
    const glow = new THREE.Mesh(geometry, this.lavaGlow);
    glow.renderOrder = SHRINE_RENDER_ORDER.glow;
    glow.matrixAutoUpdate = false;
    glow.updateMatrix();
    this.group.add(glow);
    this.meshes.push(glow);
  }

  private static poolInset(): number {
    const { poolCore } = SHRINE_EFFECTS.poisonSurface;
    return 0.5 + (Math.random() - 0.5) * poolCore;
  }

  private openSpots(
    spots: readonly THREE.Vector3[],
    count: number,
  ): THREE.Vector3[] {
    const shell =
      this.shellHandle === null
        ? null
        : this.physics.world?.getCollider(this.shellHandle);
    if (!shell) return spots.slice(0, count);
    const { clear, start, rise } = SHRINE_EFFECTS.poisonSurface.fumes;
    const reach = ShrineHall.COVER_REACH;
    const plume = new RAPIER.Cylinder(rise / 2, clear);
    const upright = { x: 0, y: 0, z: 0, w: 1 };
    const leafCover = this.leafCover().expandByScalar(clear);
    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
    const open: THREE.Vector3[] = [];
    const point = new THREE.Vector3();
    for (const spot of spots) {
      if (open.length >= count) break;
      const { x, y, z } = this.group.position;
      point.copy(this.group.position).add(spot);
      ray.origin.x = x + spot.x;
      ray.origin.y = y + spot.y + reach;
      ray.origin.z = z + spot.z;
      if (leafCover.containsPoint(point)) continue;
      if (shell.castRay(ray, reach - ShrineHall.COVER_GAP, false) >= 0)
        continue;
      const middle = { x: x + spot.x, y: 0, z: z + spot.z };
      middle.y = y + spot.y + start + rise / 2;
      if (!shell.intersectsShape(plume, middle, upright)) open.push(spot);
    }
    return open;
  }

  private leafCover(): THREE.Box3 {
    const cover = new THREE.Box3();
    if (this.leaf.children.length === 0) return cover;
    const lowered = this.leafLowered;
    for (const amount of [1 - lowered, lowered]) {
      this.setLeaf(amount);
      cover.union(new THREE.Box3().setFromObject(this.leaf));
    }
    cover.min.y = -Infinity;
    cover.max.y = Infinity;
    return cover;
  }

  private placePoison(): void {
    if (!this.poison) return;
    const { poolSpots } = SHRINE_EFFECTS.poisonSurface;
    const spots = [...this.poisonSpots];
    for (const box of this.hazards) {
      if (box === this.fluidBox) continue;
      for (let i = 0; i < poolSpots; i++)
        spots.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(box.min.x, box.max.x, ShrineHall.poolInset()),
            box.min.y,
            THREE.MathUtils.lerp(box.min.z, box.max.z, ShrineHall.poolInset()),
          ),
        );
    }
    this.poison.setSpots(spots);
  }

  private setGroup(): void {
    const [x, y, z] = SHRINE_HALL.origin;
    this.group.position.set(x, y, z);
    this.group.updateMatrixWorld(true);
  }

  private shapeOf(source: THREE.Mesh): THREE.BufferGeometry {
    return (
      this.shapes.get(source) ??
      source.geometry.clone().applyMatrix4(source.matrixWorld)
    );
  }

  private setShell(hall: GLTF, pool: GLTF | null): void {
    const pools = pool ? meshesOf(pool) : [];
    let poolIndex = 0;
    const sources = meshesOf(hall);
    const nodes = this.setParts(hall);
    for (const source of sources) {
      const surface = ShrineHall.surfaceOf(source, this.layout.fluid);
      const node = nodes.find((candidate) =>
        ShrineHall.isWithin(source, candidate),
      );
      if (node) {
        this.addPartMesh(source, surface, node);
        continue;
      }
      const geometry =
        surface === 'water'
          ? ShrineHall.poolGeometry(pools[poolIndex++])
          : this.shapeOf(source);
      this.geometries.push(geometry);
      if (surface === ShrineHall.HIDDEN) continue;
      if (surface === 'flame') {
        this.addFlamePoint(geometry, new THREE.Matrix4());
        continue;
      }
      if (surface === 'crystal')
        this.bulbs.push(...ShrineHall.bulbsIn(geometry));
      const material = this.materialFor(surface, source, this.materials);
      if (surface === 'lava' || surface === 'poison') {
        geometry.computeBoundingBox();
        const surfaceBox = geometry.boundingBox?.clone() ?? new THREE.Box3();
        surfaceBox.max.y = surfaceBox.min.y;
        this.hazards.push(surfaceBox);
        this.fluidBox = surfaceBox;
      }
      if (surface === 'poison')
        this.poisonSpots = ShrineHall.surfacePoints(
          geometry,
          SHRINE_EFFECTS.poisonSurface.moatSpots * ShrineHall.SPOT_OVERSAMPLE,
        );
      if (surface === 'lava') {
        const surfaceBox = this.fluidBox ?? new THREE.Box3();
        if (!this.lavaSplash)
          throw new Error('A lava hall needs the lava splash model');
        this.effects.addLava(
          ShrineHall.splitPours(geometry),
          surfaceBox,
          this.lavaSplash,
        );
      }
      const mesh = new THREE.Mesh(
        geometry,
        surface === 'lava' && this.lavaFall
          ? [material, this.lavaFall]
          : material,
      );
      const isRearFace = source.userData.backing === true;
      if (!isRearFace) this.shells.set(surface, mesh);
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      if (surface === 'water') this.setMirrorSurface(mesh, geometry);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.group.add(mesh);
      this.meshes.push(mesh);
      if (surface === 'lava') this.addLavaGlow(geometry);
      if (this.isSolid(surface) && !isRearFace)
        this.addTrimesh(geometry, this.group.matrixWorld);
    }
    hall.scene.traverse((child) => {
      if (child instanceof THREE.Mesh || child === hall.scene) return;
      const world = new THREE.Matrix4().multiplyMatrices(
        this.group.matrixWorld,
        child.matrixWorld,
      );
      this.markers.set(child.name, world);
    });
  }

  private setProps(
    hall: GLTF,
    props: Readonly<Record<ShrinePropName, GLTF>>,
  ): void {
    const placements = new Map<ShrinePropName, THREE.Matrix4[]>(
      ShrineHall.PROP_NAMES.map((name) => [name, []]),
    );
    hall.scene.traverse((child) => {
      const name = child.userData.prop as ShrinePropName | undefined;
      if (!name) return;
      const matrix = new THREE.Matrix4().multiplyMatrices(
        this.group.matrixWorld,
        child.matrixWorld,
      );
      placements.get(name)?.push(matrix);
      this.addMounts(props[name], matrix, placements);
    });
    for (const [name, matrices] of placements) {
      if (matrices.length > 0) this.addProp(name, props[name], matrices);
    }
  }

  private addMounts(
    prop: GLTF,
    parent: THREE.Matrix4,
    placements: Map<ShrinePropName, THREE.Matrix4[]>,
  ): void {
    prop.scene.updateMatrixWorld(true);
    prop.scene.traverse((child) => {
      if (!child.name.endsWith(ShrineHall.MOUNT_SUFFIX)) return;
      const name = child.name.slice(0, -ShrineHall.MOUNT_SUFFIX.length);
      if (name === ShrineHall.REWARD_PROP) return;
      const list = placements.get(name as ShrinePropName);
      if (!list) return;
      list.push(
        new THREE.Matrix4().multiplyMatrices(parent, child.matrixWorld),
      );
    });
  }

  private addProp(
    name: ShrinePropName,
    prop: GLTF,
    matrices: readonly THREE.Matrix4[],
  ): void {
    for (const source of meshesOf(prop)) {
      const surface = ShrineHall.surfaceOf(source, this.layout.fluid, name);
      const geometry = this.shapeOf(source);
      this.geometries.push(geometry);
      if (surface === ShrineHall.HIDDEN) continue;
      if (surface === 'flame' && name === ShrineHall.LANTERN_PROP) {
        this.addLanterns(geometry, matrices);
        continue;
      }
      if (surface === 'flame') {
        const inverse = this.group.matrixWorld.clone().invert();
        for (const matrix of matrices)
          this.addFlamePoint(
            geometry,
            new THREE.Matrix4().multiplyMatrices(inverse, matrix),
          );
        continue;
      }
      const mesh = new THREE.InstancedMesh(
        geometry,
        this.materialFor(surface, source, this.propMaterials),
        matrices.length,
      );
      const local = new THREE.Matrix4();
      const inverse = this.group.matrixWorld.clone().invert();
      const bulbs = surface === 'crystal' ? ShrineHall.bulbsIn(geometry) : [];
      matrices.forEach((matrix, index) => {
        mesh.setMatrixAt(index, local.multiplyMatrices(inverse, matrix));
        this.bulbs.push(
          ...bulbs.map((bulb) => bulb.clone().applyMatrix4(local)),
        );
        if (this.isSolid(surface)) this.addTrimesh(geometry, matrix);
        if (surface === 'portal')
          this.addTrimesh(
            geometry,
            matrix,
            this.barrierVertices,
            this.barrierIndices,
          );
        if (surface === 'veil')
          this.addTrimesh(
            geometry,
            matrix,
            this.shieldVertices,
            this.shieldIndices,
          );
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = true;
      mesh.castShadow = this.isSolid(surface);
      if (surface === 'veil') {
        this.setShieldSpan(geometry, matrices[0]);
        this.shieldMesh = mesh;
      }
      this.group.add(mesh);
      this.meshes.push(mesh);
    }
  }

  private setEffectMaterials(): void {
    for (const [surface, material] of this.effects.materials) {
      for (const materials of [
        this.materials,
        this.propMaterials,
        ...this.bakedMaterials.values(),
      ]) {
        materials.get(surface)?.dispose();
        materials.set(surface, material);
      }
    }
  }

  private addFlamePoint(
    geometry: THREE.BufferGeometry,
    local: THREE.Matrix4,
  ): void {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) return;
    const base = box.getCenter(new THREE.Vector3());
    base.y = box.min.y;
    this.flamePoints.push(base.applyMatrix4(local));
  }

  private addLanterns(
    geometry: THREE.BufferGeometry,
    matrices: readonly THREE.Matrix4[],
  ): void {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) return;
    const centre = box.getCenter(new THREE.Vector3());
    const base = centre.clone().setY(box.min.y);
    const inverse = this.group.matrixWorld.clone().invert();
    const locals = matrices.map((matrix) =>
      new THREE.Matrix4().multiplyMatrices(inverse, matrix),
    );
    this.effects.addLanterns(
      locals.map((local) => base.clone().applyMatrix4(local)),
      locals.map((local) => centre.clone().applyMatrix4(local)),
      locals.map((local) => new THREE.Vector3().setFromMatrixPosition(local)),
    );
  }

  private setMirrorSurface(
    mesh: THREE.Mesh,
    geometry: THREE.BufferGeometry,
  ): void {
    geometry.computeBoundingBox();
    const top = geometry.boundingBox?.max.y ?? 0;
    this.group.updateMatrixWorld(true);
    this.effects.mirror.level = new THREE.Vector3(0, top, 0).applyMatrix4(
      this.group.matrixWorld,
    ).y;
    mesh.renderOrder = SHRINE_RENDER_ORDER.pool;
    this.effects.mirror.hide(mesh);
    this.effects.refraction.hide(mesh);
    const box = geometry.boundingBox
      ?.clone()
      .applyMatrix4(this.group.matrixWorld);
    if (box)
      this.poolBox.union(box.expandByScalar(SHRINE_EFFECTS.water.cullMargin));
  }

  private isPoolInView(camera: THREE.Camera): boolean {
    if (this.poolBox.isEmpty()) return false;
    this.viewProjection
      .copy(camera.matrixWorld)
      .invert()
      .premultiply(camera.projectionMatrix);
    this.frustum.setFromProjectionMatrix(this.viewProjection);
    return this.frustum.intersectsBox(this.poolBox);
  }

  private setShieldSpan(
    geometry: THREE.BufferGeometry,
    matrix: THREE.Matrix4 | undefined,
  ): void {
    if (!matrix) return;
    geometry.computeBoundingBox();
    const box = geometry.boundingBox?.clone().applyMatrix4(matrix);
    if (box) this.effects.setShieldSpan(box.min.y, box.max.y - box.min.y);
  }

  private shellBounds(): THREE.Box3 {
    const bounds = new THREE.Box3();
    for (const mesh of this.meshes) {
      if (mesh instanceof THREE.InstancedMesh) continue;
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) bounds.union(mesh.geometry.boundingBox);
    }
    return bounds;
  }

  private isSolid(surface: ShrineSurface): boolean {
    return (SHRINE_HALL.solidSurfaces as readonly ShrineSurface[]).includes(
      surface,
    );
  }

  private static isWithin(
    object: THREE.Object3D,
    ancestor: THREE.Object3D,
  ): boolean {
    for (let node: THREE.Object3D | null = object; node; node = node.parent)
      if (node === ancestor) return true;
    return false;
  }

  private setParts(hall: GLTF): THREE.Object3D[] {
    const drawbridge = this.layout.drawbridge;
    const names = drawbridge
      ? [...this.layout.parts, drawbridge.node]
      : this.layout.parts;
    const nodes: THREE.Object3D[] = [];
    for (const name of names) {
      const node = hall.scene.getObjectByName(name);
      if (!node) throw new Error(`Shrine hall part "${name}" is missing`);
      const part = name === drawbridge?.node ? this.leaf : new THREE.Group();
      node.matrixWorld.decompose(part.position, part.quaternion, part.scale);
      part.name = name;
      this.parts.set(name, part);
      this.group.add(part);
      nodes.push(node);
    }
    this.leafRaised.copy(this.leaf.quaternion);
    return nodes;
  }

  private addPartMesh(
    source: THREE.Mesh,
    surface: ShrineSurface,
    node: THREE.Object3D,
  ): void {
    const part = this.parts.get(node.name);
    if (!part) return;
    const geometry = source.geometry
      .clone()
      .applyMatrix4(
        node.matrixWorld.clone().invert().multiply(source.matrixWorld),
      );
    this.geometries.push(geometry);
    if (surface === ShrineHall.HIDDEN) return;
    const mesh = new THREE.Mesh(
      geometry,
      this.materialFor(surface, source, this.propMaterials),
    );
    mesh.name = source.name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    part.add(mesh);
    this.meshes.push(mesh);
    if (part === this.leaf && this.isSolid(surface))
      appendTrimesh(
        geometry,
        new THREE.Matrix4(),
        this.leafVertices,
        this.leafIndices,
      );
  }

  private setLeafBody(world: RAPIER.World): void {
    if (this.leafIndices.length === 0) return;
    this.leaf.updateMatrixWorld(true);
    const position = this.leaf.getWorldPosition(new THREE.Vector3());
    const rotation = this.leaf.getWorldQuaternion(new THREE.Quaternion());
    this.leafBody = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(position.x, position.y, position.z)
        .setRotation(rotation),
    );
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(this.leafVertices),
        new Uint32Array(this.leafIndices),
        ShrineHall.WALK_FLAGS,
      ),
      this.leafBody,
    );
    this.leafVertices.length = 0;
    this.leafIndices.length = 0;
  }

  private lowerLeaf(delta: number): void {
    const time = this.layout.drawbridge?.lowerTime ?? 1;
    const amount = Math.min(this.leafLowered + delta / time, 1);
    this.setLeaf(amount);
    if (amount >= 1) this.isLeafLowering = false;
  }

  private setLeaf(amount: number): void {
    const drawbridge = this.layout.drawbridge;
    if (!drawbridge) return;
    this.leafLowered = amount;
    this.leafTurn.setFromAxisAngle(
      ShrineHall.HINGE_AXIS,
      drawbridge.lift * THREE.MathUtils.smootherstep(amount, 0, 1),
    );
    this.leaf.quaternion.multiplyQuaternions(this.leafRaised, this.leafTurn);
    this.leaf.updateMatrixWorld(true);
    const rotation = this.leaf.getWorldQuaternion(this.leafTurn);
    if (amount < 1) {
      this.leafBody?.setBodyType(
        RAPIER.RigidBodyType.KinematicPositionBased,
        true,
      );
      this.leafBody?.setNextKinematicRotation(rotation);
      return;
    }
    this.leafBody?.setBodyType(RAPIER.RigidBodyType.Fixed, true);
    this.leafBody?.setRotation(rotation, true);
  }

  private addTrimesh(
    geometry: THREE.BufferGeometry,
    matrix: THREE.Matrix4,
    vertices = this.colliderVertices,
    indices = this.colliderIndices,
  ): void {
    appendTrimesh(geometry, matrix, vertices, indices);
  }

  private setColliders(): void {
    const world = this.physics.world;
    if (!world) return;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    this.setLeafBody(world);
    this.addBarrier(world, this.barrierVertices, this.barrierIndices);
    if (this.shieldIndices.length > 0)
      this.shieldShape = {
        vertices: new Float32Array(this.shieldVertices),
        indices: new Uint32Array(this.shieldIndices),
      };
    this.shieldVertices.length = 0;
    this.shieldIndices.length = 0;
    this.raiseShield();
  }

  private addBarrier(
    world: RAPIER.World,
    vertices: number[],
    indices: number[],
  ): number | null {
    const handle = this.addBarrierShape(
      world,
      new Float32Array(vertices),
      new Uint32Array(indices),
    );
    vertices.length = 0;
    indices.length = 0;
    return handle;
  }

  private addBarrierShape(
    world: RAPIER.World,
    vertices: Float32Array,
    indices: Uint32Array,
  ): number | null {
    if (!this.body || indices.length === 0) return null;
    const barrier = world.createCollider(
      RAPIER.ColliderDesc.trimesh(vertices, indices),
      this.body,
    );
    this.barrierHandles.push(barrier.handle);
    this.physics.deflectingColliders.add(barrier.handle);
    this.physics.cameraBlockers.add(barrier.handle);
    return barrier.handle;
  }

  private static applyBakedShadow(material: THREE.MeshStandardMaterial): void {
    extendShader(material, 'bakedShadow', (shader) => {
      shader.uniforms.uBakedShadow = ShrineHall.BAKED_SHADOW;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uBakedShadow;\nvoid main() {')
        .replace(
          '#include <lights_fragment_end>',
          `${bakedShadow}\n#include <lights_fragment_end>`,
        );
    });
  }

  private setLight(): void {
    const { sky, ground } = this.theme.hemisphere;
    this.hemisphere.color.set(sky);
    this.hemisphere.groundColor.set(ground);
    this.hemisphere.intensity = SHRINE_HALL.hemisphere.intensity;
    const { intensity: keyIntensity, direction } = SHRINE_HALL.key;
    this.key.color.set(this.theme.key);
    this.key.intensity = keyIntensity;
    this.key.position.set(...direction);
    for (const lamp of this.layout.lights) {
      const light = new THREE.PointLight(
        lamp.color,
        lamp.intensity,
        lamp.distance,
        lamp.decay,
      );
      light.position.fromArray(lamp.position);
      this.lamps.push(light);
      this.group.add(light);
    }
  }

  private setShadow(bounds: THREE.Box3): void {
    const { mapSize, bias, normalBias, reach, near } = SHRINE_HALL.shadow;
    const centre = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const direction = new THREE.Vector3(
      ...SHRINE_HALL.key.direction,
    ).normalize();
    this.shadowLift.copy(direction).multiplyScalar(reach + size.y);
    this.key.target.position.copy(centre);
    this.key.position.copy(centre).add(this.shadowLift);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(mapSize, mapSize);
    this.key.shadow.bias = bias;
    this.key.shadow.normalBias = normalBias;
    const camera = this.key.shadow.camera;
    camera.left = -reach;
    camera.right = reach;
    camera.top = reach;
    camera.bottom = -reach;
    camera.near = near;
    camera.far = (reach + size.y) * 2;
    camera.updateProjectionMatrix();
  }
}
