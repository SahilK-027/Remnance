import * as THREE from 'three';
import { FIRE } from '../../../Config/fire';
import { VILLAGES } from '../../../Config/villages';
import noise from '../../../Shaders/Chunks/planeNoise.glsl';
import scorchFragment from '../../../Shaders/Patches/VillageScorch/fragment.glsl';
import scorchFragmentPars from '../../../Shaders/Patches/VillageScorch/fragmentPars.glsl';
import scorchVertex from '../../../Shaders/Patches/VillageScorch/vertex.glsl';
import scorchVertexPars from '../../../Shaders/Patches/VillageScorch/vertexPars.glsl';
import type { SunTiming } from '../../../Types/dayNight';
import type { ScorchUniforms } from '../../../Types/fire';
import type { Season } from '../../../Types/seasons';
import type {
  VillageId,
  VillageModels,
  VillagesEvents,
  VillagesSetup,
  VillageTextureConfig,
} from '../../../Types/villages';
import type { WindState } from '../../../Types/wind';
import EventEmitter from '../../Core/EventEmitter';
import { nightShare } from '../../Utils/nightShare';
import { extendShader, insertSurface } from '../../Utils/shaderPatch';
import type BurnableThing from '../Fire/BurnableThing';
import { findThings } from '../Fire/findThings';
import type HeightField from '../Terrain/HeightField';
import BrokenMill from './BrokenMill';
import LanternCrystal from './LanternCrystal';
import type VillageFloors from './VillageFloors';
import VillageGreen from './VillageGreen';
import VillageSolids from './VillageSolids';

interface Village {
  readonly id: VillageId;
  readonly root: THREE.Object3D;
  readonly inside: readonly THREE.Object3D[];
  readonly x: number;
  readonly z: number;
}

export default class Villages {
  private static readonly INSIDE = 'in_';
  private static readonly DRIFTS = 'out_sand';
  private static readonly WHEEL = 'wheel_drift';
  private static readonly CRYSTAL = 'crystal';
  private static readonly GEM = 'gem_crystal';

  private readonly heightField: HeightField;
  private readonly ground: THREE.Material;
  private readonly solids: VillageSolids;
  private readonly green: VillageGreen;
  private readonly materials: Map<string, THREE.Material>;
  private readonly villages: Village[];
  private readonly timing: SunTiming;
  private readonly scorch: ScorchUniforms;
  private readonly burnables: BurnableThing[];
  private wheel: THREE.Object3D | null;
  private mill: BrokenMill | null;
  private crystal: LanternCrystal | null;

  public readonly floors: VillageFloors;
  public readonly group: THREE.Group;
  public readonly events: EventEmitter<VillagesEvents>;

  public constructor({
    floors,
    heightField,
    physics,
    ground,
    timing,
    scorch,
  }: VillagesSetup) {
    this.floors = floors;
    this.heightField = heightField;
    this.ground = ground;
    this.timing = timing;
    this.scorch = scorch;
    this.burnables = [];
    this.solids = new VillageSolids(physics);
    this.green = new VillageGreen();
    this.materials = new Map();
    this.villages = [];
    this.wheel = null;
    this.mill = null;
    this.crystal = null;
    this.group = new THREE.Group();
    this.group.name = 'Villages';
    this.events = new EventEmitter();
  }

  public get isFurnished(): boolean {
    return this.villages.length > 0;
  }

  public get things(): readonly BurnableThing[] {
    return this.burnables;
  }

  public isUnderArch(x: number, z: number): boolean {
    const { arch } = VILLAGES;
    const awayX = x - arch.x;
    const awayZ = z - arch.z;
    const cos = Math.cos(arch.yaw);
    const sin = Math.sin(arch.yaw);
    return (
      Math.abs(awayX * cos + awayZ * sin) < arch.halfWidth &&
      Math.abs(awayX * sin - awayZ * cos) < arch.reach
    );
  }

  public furnish({ models, textures, burnt }: VillageModels): void {
    if (this.isFurnished) return;
    for (const site of VILLAGES.sites) {
      const root = models[site.id].scene;
      root.position.set(site.x, 0, site.z);
      this.solids.take(root);
      const things = findThings(root, site.id);
      for (const thing of things)
        if (burnt[site.id].includes(thing.id)) thing.blacken();
      this.burnables.push(...things);
      this.dress(root, textures);
      this.wheel ??= root.getObjectByName(Villages.WHEEL) ?? null;
      if (site.id === 'river') this.setMill(root);
      if (site.id === 'ruins') this.setCrystal(root);
      this.villages.push({
        id: site.id,
        root,
        inside: root.children.filter(({ name }) =>
          name.startsWith(Villages.INSIDE),
        ),
        x: site.x + site.middle,
        z: site.z,
      });
      this.group.add(root);
    }
    this.group.updateMatrixWorld(true);
  }

  public showColliders(isShown: boolean): void {
    this.solids.show(isShown);
  }

  public visit(index: number): void {
    const site = VILLAGES.sites[index];
    if (!site) return;
    const x = site.x + site.visit[0];
    const z = site.z + site.visit[1];
    this.events.emit(
      'visit',
      new THREE.Vector3(x, this.heightField.getHeight(x, z), z),
    );
  }

  public applySeason(from: Season, to: Season, progress: number): void {
    this.green.applySeason(from, to, progress);
  }

  public mend(): void {
    for (const thing of this.burnables) if (thing.isBurnt) thing.mend();
    this.events.emit('mended');
  }

  public pushMill(): void {
    this.mill?.push();
  }

  public update(
    focus: THREE.Vector3,
    delta: number,
    wind: WindState,
    hour: number,
  ): void {
    this.floors.update(focus);
    const { sunrise, sunset } = this.timing;
    for (const { id, root, inside, x, z } of this.villages) {
      const distance = Math.hypot(focus.x - x, focus.z - z);
      root.visible = distance < VILLAGES.shownWithin;
      const isNear = distance < VILLAGES.insideWithin;
      for (const part of inside) part.visible = isNear;
      if (!root.visible) continue;
      if (id === 'river') this.mill?.update(delta, wind);
      if (id === 'ruins')
        this.crystal?.update(delta, nightShare(hour, sunrise, sunset), isNear);
    }
    if (this.wheel?.parent?.visible)
      this.wheel.rotation.x =
        (this.wheel.rotation.x + VILLAGES.wheelTurn * delta) % (Math.PI * 2);
  }

  public destroy(): void {
    this.solids.destroy();
    this.floors.destroy();
    this.mill?.destroy();
    this.crystal?.destroy();
    this.group.traverse((child) => {
      if (child instanceof THREE.Mesh)
        (child.geometry as THREE.BufferGeometry).dispose();
    });
    for (const material of this.materials.values()) material.dispose();
    this.group.removeFromParent();
    this.events.destroy();
  }

  private dress(
    root: THREE.Object3D,
    textures: VillageModels['textures'],
  ): void {
    root.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const own = mesh.material as THREE.Material;
      mesh.material =
        mesh.name === Villages.DRIFTS
          ? this.ground
          : this.materialFor(own.name, textures);
      own.dispose();
      mesh.castShadow = !mesh.name.startsWith(Villages.INSIDE);
      mesh.receiveShadow = true;
    });
  }

  private materialFor(
    name: string,
    textures: VillageModels['textures'],
  ): THREE.Material {
    const existing = this.materials.get(name);
    if (existing) return existing;
    const configs: Readonly<Record<string, VillageTextureConfig>> =
      VILLAGES.textures;
    const isCutOut = configs[name]?.isCutOut === true;
    const material =
      name === Villages.CRYSTAL
        ? new THREE.MeshBasicMaterial({ name, vertexColors: true })
        : new THREE.MeshLambertMaterial({
            name,
            map: textures[name] ?? null,
            vertexColors: true,
            alphaTest: isCutOut ? VILLAGES.alphaTest : 0,
            side: isCutOut ? THREE.DoubleSide : THREE.FrontSide,
          });
    if (name !== Villages.CRYSTAL) {
      this.green.apply(material);
      this.addScorch(material);
    }
    this.materials.set(name, material);
    return material;
  }

  private addScorch(material: THREE.Material): void {
    material.defines = {
      ...material.defines,
      SCORCH_SLOTS: FIRE.scorch.slots,
    };
    extendShader(material, 'villageScorch', (shader) => {
      Object.assign(shader.uniforms, this.scorch);
      insertSurface(shader, {
        vertexPars: scorchVertexPars,
        vertex: scorchVertex,
        fragmentPars: `${noise}\n${scorchFragmentPars}`,
        fragment: scorchFragment,
      });
    });
  }

  private setMill(root: THREE.Object3D): void {
    this.mill = new BrokenMill(root);
    this.mill.events.on('creaked', (creak) => {
      this.events.emit('creaked', creak);
    });
  }

  private setCrystal(root: THREE.Object3D): void {
    const gem = root.getObjectByName(Villages.GEM);
    if (!gem) throw new Error('The lantern needs its crystal');
    this.crystal = new LanternCrystal(gem);
    const own = this.materials.get(Villages.CRYSTAL);
    if (own) this.crystal.paint(own);
    for (const name of VILLAGES.crystal.stone.materials) {
      const material = this.materials.get(name);
      if (material) this.crystal.light(material);
    }
  }
}
