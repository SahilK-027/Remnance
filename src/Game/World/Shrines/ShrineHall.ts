import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { REMEMBERED_PATH } from '../../../Config/rememberedPath';
import { SHRINE_EFFECTS, SHRINE_HALL } from '../../../Config/shrines';
import bakedShadow from '../../../Shaders/Patches/BakedShadow/fragment.glsl';
import type {
  FloorMapping,
  TrialTileLook,
} from '../../../Types/rememberedPath';
import type {
  ShrineHallSetup,
  ShrinePropName,
  ShrineSurface,
  ShrineTextures,
} from '../../../Types/shrines';
import type Physics from '../../Core/Physics/Physics';
import { meshesOf } from '../../Utils/gltf';
import { extendShader } from '../../Utils/shaderPatch';
import { appendTrimesh } from '../../Utils/trimesh';
import PathTrial from './RememberedPath/PathTrial';
import RewardTerminal from './Reward/RewardTerminal';
import ShrineEffects from './ShrineEffects';

export default class ShrineHall {
  private static readonly SURFACES: Readonly<Record<string, ShrineSurface>> = {
    m_floor: 'floor',
    m_bay: 'bay',
    m_wall: 'wall',
    m_trim: 'trim',
    m_relief: 'relief',
    m_runner: 'runner',
    m_crystal: 'crystal',
    m_fluid: 'water',
    m_landing: 'landing',
    m_veil: 'veil',
    m_screen: 'screen',
    m_flame: 'flame',
    m_ramp: 'ramp',
  };
  private static readonly HIDDEN: ShrineSurface = 'ramp'; // invisible slopes over stair flights, collision only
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
  }; // share of the baked light Inyo's shadow takes away
  private static readonly GRID_MARKER = 'tile_grid';
  private static readonly TERMINAL_MARKER = 'prop_terminal'; // the memory terminal's foot
  private static readonly EXIT_MARKER = 'exit_door'; // just behind the portal veil
  private static readonly REWARD_MARKER = 'prop_reward_sanctum'; // the sanctum foot the reward terminal stands above
  private static readonly MOUNT_SUFFIX = '_mount'; // an empty named <prop>_mount inside a prop places that prop on it

  private readonly physics: Physics;
  private readonly localPoint: THREE.Vector3;
  private readonly shadowLift: THREE.Vector3; // key light offset from the spot it shadows
  private bay: THREE.BufferGeometry | null; // the recessed floor the trial tiles stand in
  private readonly poolBox: THREE.Box3; // world box of the pool surface, the mirror and refraction draw only while it is in view
  private readonly frustum: THREE.Frustum;
  private readonly viewProjection: THREE.Matrix4;
  private readonly materials: Map<ShrineSurface, THREE.Material>; // hall shell, lit by the baked lightmap
  private readonly propMaterials: Map<ShrineSurface, THREE.Material>; // instanced props, no second UV set
  private readonly geometries: THREE.BufferGeometry[];
  private readonly markers: Map<string, THREE.Matrix4>; // hall markers by name, in world space
  private readonly hemisphere: THREE.HemisphereLight;
  private readonly key: THREE.DirectionalLight; // soft overhead light so normal maps read under the flat lightmap
  private readonly effects: ShrineEffects;
  private readonly casters: THREE.Object3D[]; // hall props and tiles that cast live shadows
  private readonly lamps: THREE.PointLight[]; // the few real lights that give the hall speculars and moving light on Inyo
  private reflection: THREE.WebGLRenderTarget | null; // prefiltered capture of the hall the stone reflects
  private readonly flamePoints: THREE.Vector3[]; // hall-local flame bases, where the fire billboards stand
  private elapsed: number; // s since the hall opened
  private readonly colliderVertices: number[];
  private readonly colliderIndices: number[];
  private readonly barrierVertices: number[]; // exit portal: blocks Inyo, camera and arrows
  private readonly barrierIndices: number[];
  private readonly shieldVertices: number[]; // reward shield: blocks like the portal and ripples where arrows hit
  private readonly shieldIndices: number[];
  private shieldHandle: number | null;
  private shieldShape: { vertices: Float32Array; indices: Uint32Array } | null; // kept so the shield can rise again
  private shieldMesh: THREE.InstancedMesh | null;
  private shieldBreak: number; // 0 whole, 1 gone
  private isShieldBreaking: boolean;
  private readonly rewardScreen: THREE.ShaderMaterial; // the reward terminal's own screen, apart from the memory terminal's
  private readonly rewardFoot: THREE.Vector3; // hall-local
  private readonly exitPoint: THREE.Vector3; // world
  private readonly barrierHandles: number[];
  private body: RAPIER.RigidBody | null;

  public readonly group: THREE.Group;
  public readonly meshes: THREE.Mesh[];
  public readonly trial: PathTrial; // the Remembered Path on the hall floor
  public readonly reward: RewardTerminal; // the unlock terminal on the sanctum dais

  public constructor(setup: ShrineHallSetup) {
    this.physics = setup.physics;
    this.localPoint = new THREE.Vector3();
    this.bay = null;
    this.poolBox = new THREE.Box3();
    this.frustum = new THREE.Frustum();
    this.viewProjection = new THREE.Matrix4();
    this.effects = new ShrineEffects(setup.noise, setup.lightShafts);
    this.materials = ShrineHall.createMaterials(setup.textures, true);
    this.propMaterials = ShrineHall.createMaterials(setup.textures, false);
    for (const material of this.propMaterials.values())
      material.side = THREE.DoubleSide;
    this.key = new THREE.DirectionalLight();
    this.lamps = [];
    this.reflection = null;
    this.flamePoints = [];
    this.elapsed = 0;
    this.geometries = [];
    this.markers = new Map();
    this.hemisphere = new THREE.HemisphereLight();
    this.colliderVertices = [];
    this.colliderIndices = [];
    this.barrierVertices = [];
    this.barrierIndices = [];
    this.barrierHandles = [];
    this.shieldVertices = [];
    this.shieldIndices = [];
    this.shieldHandle = null;
    this.shieldShape = null;
    this.shieldMesh = null;
    this.shieldBreak = 0;
    this.isShieldBreaking = false;
    this.body = null;
    this.rewardFoot = new THREE.Vector3();
    this.exitPoint = new THREE.Vector3();
    this.group = new THREE.Group();
    this.shadowLift = new THREE.Vector3();
    this.meshes = [];

    this.setEffectMaterials();
    this.setGroup();
    this.setShell(setup.hall, setup.pool);
    this.setProps(setup.hall, setup.props);
    this.rewardScreen = this.setRewardTerminal(setup.props.terminal);
    this.setColliders();
    this.setLight();
    this.trial = this.createTrial(setup.trialTile);
    this.reward = new RewardTerminal({
      parent: this.group,
      foot: this.rewardFoot,
      screen: this.rewardScreen,
      screens: setup.rewardScreens,
    });
    this.trial.events.on('solved', this.handleSolved);
    this.effects.addFlames(this.flamePoints);
    const bounds = this.shellBounds();
    this.effects.addMotes(bounds);
    this.setShadow(bounds);
    this.group.add(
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

  public marker(name: string, position: THREE.Vector3): number {
    const matrix = this.markers.get(name);
    if (!matrix) throw new Error(`Shrine hall marker "${name}" is missing`);
    position.setFromMatrixPosition(matrix);
    const forward = new THREE.Vector3(0, 0, -1).transformDirection(matrix);
    return Math.atan2(forward.x, forward.z);
  }

  public captureReflection(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
  ): void {
    const { size, height, intensity, near, far } = SHRINE_HALL.reflection;
    const cubeTarget = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.HalfFloatType,
    });
    const cubeCamera = new THREE.CubeCamera(near, far, cubeTarget);
    cubeCamera.position.set(0, height, 0);
    this.group.add(cubeCamera);
    cubeCamera.updateMatrixWorld(true);
    this.effects.group.visible = false;
    const shadowAuto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    cubeCamera.update(renderer, scene);
    renderer.shadowMap.autoUpdate = shadowAuto;
    this.effects.group.visible = true;
    cubeCamera.removeFromParent();
    const generator = new THREE.PMREMGenerator(renderer);
    this.reflection = generator.fromCubemap(cubeTarget.texture);
    generator.dispose();
    cubeTarget.dispose();
    for (const materials of [this.materials, this.propMaterials]) {
      for (const material of materials.values()) {
        if (!(material instanceof THREE.MeshStandardMaterial)) continue;
        material.envMap = this.reflection.texture;
        material.envMapIntensity = intensity;
        material.needsUpdate = true;
      }
      for (const surface of ['floor', 'bay'] as const) {
        const slab = materials.get(surface);
        if (slab instanceof THREE.MeshStandardMaterial)
          slab.envMapIntensity = SHRINE_HALL.marble.reflection;
      }
    }
    const tiles = this.trial.tileMaterial;
    tiles.envMap = this.reflection.texture;
    tiles.envMapIntensity = SHRINE_HALL.marble.reflection;
    tiles.needsUpdate = true;
  }

  public get waterLevel(): number {
    return this.effects.mirror.level;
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

  public deflected(point: THREE.Vector3, collider: number): void {
    if (collider === this.shieldHandle) this.effects.shieldImpact(point);
  }

  public update(delta: number, feet: THREE.Vector3 | null): void {
    this.elapsed += delta;
    if (feet) this.followShadow(feet);
    if (this.isShieldBreaking) {
      const amount = this.shieldBreak + delta / SHRINE_EFFECTS.shield.breakTime;
      this.setShieldBreak(Math.min(amount, 1));
      if (amount >= 1) this.isShieldBreaking = false;
    }
    this.trial.update(feet ? this.toLocal(feet) : null, delta);
    this.reward.update(delta);
    this.effects.update(delta);
    const { speed, depth } = SHRINE_EFFECTS.glyphPulse;
    const glow =
      SHRINE_HALL.trimGlow *
      (1 - depth * 0.5 + depth * 0.5 * Math.sin(this.elapsed * speed));
    for (const materials of [this.materials, this.propMaterials]) {
      const trim = materials.get('trim');
      if (trim instanceof THREE.MeshStandardMaterial)
        trim.emissiveIntensity = glow;
    }
  }

  public wake(): void {
    this.trial.solve();
    this.breakShield(true);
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
    const world = this.physics.world;
    const shape = this.shieldShape;
    if (!world || !shape || this.shieldHandle !== null) return;
    this.shieldHandle = this.addBarrierShape(
      world,
      shape.vertices,
      shape.indices,
    );
  }

  public toLocal(world: THREE.Vector3): THREE.Vector3 {
    return this.localPoint.copy(world).sub(this.group.position);
  }

  public destroy(): void {
    this.trial.destroy();
    this.group.removeFromParent();
    this.trial.events.off('solved', this.handleSolved);
    this.reward.destroy();
    this.rewardScreen.dispose();
    this.effects.destroy();
    this.key.dispose();
    for (const lamp of this.lamps) lamp.dispose();
    this.reflection?.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    const effectMaterials = new Set<THREE.Material>(
      this.effects.materials.values(),
    );
    for (const materials of [this.materials, this.propMaterials]) {
      for (const material of materials.values()) {
        if (!effectMaterials.has(material)) material.dispose();
      }
    }
    for (const mesh of this.meshes) {
      if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    }
    this.hemisphere.dispose();
    for (const handle of this.barrierHandles) {
      this.physics.deflectingColliders.delete(handle);
      this.physics.cameraBlockers.delete(handle);
    }
    if (this.body) this.physics.world?.removeRigidBody(this.body);
    this.body = null;
  }

  private readonly handleSolved = (): void => {
    this.breakShield(false);
    this.reward.setState('active');
  };

  private setRewardTerminal(model: GLTF): THREE.ShaderMaterial {
    const source = this.effects.materials.get('screen');
    const sanctum = this.markers.get(ShrineHall.REWARD_MARKER);
    if (!source || !sanctum)
      throw new Error('The shrine hall needs a reward sanctum and a screen');
    const screen = source.clone();
    screen.uniforms.uTime = source.uniforms.uTime ?? { value: 0 };
    const world = sanctum
      .clone()
      .multiply(
        new THREE.Matrix4().makeTranslation(0, SHRINE_HALL.reward.lift, 0),
      );
    const local = this.group.matrixWorld.clone().invert().multiply(world);
    this.rewardFoot.setFromMatrixPosition(local);
    for (const part of meshesOf(model)) {
      const surface = ShrineHall.surfaceOf(part, 'terminal');
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
      this.geometries.push(geometry);
      if (this.isSolid(surface)) this.addCollider(geometry, world);
      const mesh = new THREE.Mesh(
        geometry,
        surface === 'screen' ? screen : this.propMaterials.get(surface),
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
    baked: boolean,
  ): Map<ShrineSurface, THREE.Material> {
    const {
      normalScale,
      trimGlow,
      crystalColor,
      crystalGlow,
      placeholderColors,
    } = SHRINE_HALL;
    const normal = new THREE.Vector2(normalScale, normalScale);
    textures.lightmap.channel = 1;
    for (const texture of Object.values(textures) as THREE.Texture[])
      texture.anisotropy = SHRINE_HALL.anisotropy;
    const light = baked
      ? {
          lightMap: textures.lightmap,
          lightMapIntensity: SHRINE_HALL.lightmapScale * Math.PI,
        }
      : {};
    const { stone } = SHRINE_HALL.roughness;
    const { marble } = SHRINE_HALL;
    const slab = (): THREE.MeshStandardMaterial =>
      new THREE.MeshStandardMaterial({
        roughness: marble.roughness,
        color: marble.tint,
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
          color: new THREE.Color(crystalColor).multiplyScalar(crystalGlow),
          toneMapped: false,
        }),
      ],
      ['water', placeholder(placeholderColors.water)],
      ['landing', placeholder(placeholderColors.landing)],
      [
        'veil',
        new THREE.MeshBasicMaterial({
          color: placeholderColors.veil,
          transparent: true,
          opacity: SHRINE_HALL.veilOpacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      ],
      ['screen', placeholder(placeholderColors.screen)],
      ['flame', placeholder(placeholderColors.flame)],
    ]);
    if (baked)
      for (const material of materials.values())
        if (material instanceof THREE.MeshStandardMaterial && material.lightMap)
          ShrineHall.shadeBakedLight(material);
    return materials;
  }

  private static poolGeometry(
    pool: THREE.Mesh | undefined,
  ): THREE.BufferGeometry {
    if (!pool) throw new Error('The pool model needs one grid per hall fluid');
    return pool.geometry.clone();
  }

  private static surfaceOf(
    mesh: THREE.Mesh,
    prop?: ShrinePropName,
  ): ShrineSurface {
    const material = mesh.material;
    const name = Array.isArray(material) ? '' : material.name;
    const surface = ShrineHall.SURFACES[name];
    if (!surface)
      throw new Error(`Shrine mesh "${mesh.name}" has no known material`);
    return surface === 'veil' && prop === ShrineHall.PORTAL_PROP
      ? 'portal'
      : surface;
  }

  private setGroup(): void {
    const [x, y, z] = SHRINE_HALL.origin;
    this.group.position.set(x, y, z);
    this.group.updateMatrixWorld(true);
  }

  private setShell(hall: GLTF, pool: GLTF): void {
    const pools = meshesOf(pool);
    let poolIndex = 0;
    for (const source of meshesOf(hall)) {
      const surface = ShrineHall.surfaceOf(source);
      const geometry =
        surface === 'water'
          ? ShrineHall.poolGeometry(pools[poolIndex++])
          : source.geometry.clone().applyMatrix4(source.matrixWorld);
      this.geometries.push(geometry);
      if (surface === 'bay') this.bay = geometry;
      if (surface === ShrineHall.HIDDEN) {
        this.addCollider(geometry, this.group.matrixWorld);
        continue;
      }
      if (surface === 'flame') {
        this.addFlamePoint(geometry, new THREE.Matrix4());
        continue;
      }
      const mesh = new THREE.Mesh(geometry, this.materials.get(surface));
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      if (surface === 'water') this.setMirrorSurface(mesh, geometry);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.group.add(mesh);
      this.meshes.push(mesh);
      if (this.isSolid(surface))
        this.addCollider(geometry, this.group.matrixWorld);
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
      const surface = ShrineHall.surfaceOf(source, name);
      const geometry = source.geometry.clone().applyMatrix4(source.matrixWorld);
      this.geometries.push(geometry);
      if (surface === ShrineHall.HIDDEN) {
        for (const matrix of matrices) this.addCollider(geometry, matrix);
        continue;
      }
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
        this.propMaterials.get(surface),
        matrices.length,
      );
      const local = new THREE.Matrix4();
      const inverse = this.group.matrixWorld.clone().invert();
      matrices.forEach((matrix, index) => {
        mesh.setMatrixAt(index, local.multiplyMatrices(inverse, matrix));
        if (this.isSolid(surface)) this.addCollider(geometry, matrix);
        if (surface === 'portal')
          this.addCollider(
            geometry,
            matrix,
            this.barrierVertices,
            this.barrierIndices,
          );
        if (surface === 'veil')
          this.addCollider(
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
      for (const materials of [this.materials, this.propMaterials]) {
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

  private addCollider(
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
    world.createCollider(
      RAPIER.ColliderDesc.trimesh(
        new Float32Array(this.colliderVertices),
        new Uint32Array(this.colliderIndices),
      ),
      this.body,
    );
    this.colliderVertices.length = 0;
    this.colliderIndices.length = 0;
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

  private createTrial(tile: TrialTileLook): PathTrial {
    const screen = this.effects.materials.get('screen');
    const floor = this.materials.get('bay');
    if (!screen) throw new Error('The shrine hall needs a terminal screen');
    if (!this.bay || !(floor instanceof THREE.MeshStandardMaterial))
      throw new Error('The shrine hall needs a baked floor bay');
    const gridCentre = new THREE.Vector3();
    const terminal = new THREE.Vector3();
    this.marker(ShrineHall.GRID_MARKER, gridCentre);
    const terminalYaw = this.marker(ShrineHall.TERMINAL_MARKER, terminal);
    this.addTileCollider(gridCentre);
    const trial = new PathTrial({
      parent: this.group,
      gridCentre: gridCentre.sub(this.group.position),
      terminal: terminal.sub(this.group.position),
      terminalYaw,
      screen,
      floor,
      floorMapping: ShrineHall.floorMapping(this.bay),
      tile,
    });
    ShrineHall.shadeBakedLight(trial.tileMaterial);
    return trial;
  }

  private addTileCollider(centre: THREE.Vector3): void {
    const world = this.physics.world;
    if (!world || !this.body) return;
    const { grid } = REMEMBERED_PATH;
    const pitch = grid.tile + grid.gap;
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        (grid.cols * pitch) / 2,
        grid.height / 2,
        (grid.rows * pitch) / 2,
      ).setTranslation(centre.x, centre.y + grid.height / 2, centre.z),
      this.body,
    );
  }

  private static floorMapping(bay: THREE.BufferGeometry): FloorMapping {
    const position = bay.getAttribute('position');
    const light = bay.getAttribute('uv1');
    let low = 0;
    let high = 0;
    for (let i = 1; i < position.count; i++) {
      const sum = position.getX(i) + position.getZ(i);
      if (sum < position.getX(low) + position.getZ(low)) low = i;
      if (sum > position.getX(high) + position.getZ(high)) high = i;
    }
    const lightScale = new THREE.Vector2(
      (light.getX(high) - light.getX(low)) /
        (position.getX(high) - position.getX(low)),
      (light.getY(high) - light.getY(low)) /
        (position.getZ(high) - position.getZ(low)),
    );
    return {
      lightOrigin: new THREE.Vector2(
        light.getX(low) - position.getX(low) * lightScale.x,
        light.getY(low) - position.getZ(low) * lightScale.y,
      ),
      lightScale,
    };
  }

  private static shadeBakedLight(material: THREE.MeshStandardMaterial): void {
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
    const { sky, ground, intensity } = SHRINE_HALL.hemisphere;
    this.hemisphere.color.set(sky);
    this.hemisphere.groundColor.set(ground);
    this.hemisphere.intensity = intensity;
    const { color, intensity: keyIntensity, direction } = SHRINE_HALL.key;
    this.key.color.set(color);
    this.key.intensity = keyIntensity;
    this.key.position.set(...direction);
    for (const lamp of SHRINE_HALL.lights) {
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
