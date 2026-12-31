import * as THREE from 'three';
import { FORAGE, FORAGE_KIND, FORAGE_STATE } from '../../../Config/forage';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { Huntable, HuntHit } from '../../../Types/archery';
import type {
  ForageEvents,
  ForageItem,
  ForageKind,
  ForageSave,
  ForageSetup,
  ForageSpot,
  PalmHold,
} from '../../../Types/forage';
import type { ItemSpot } from '../../../Types/pickups';
import type { PlacementSet } from '../../../Types/placement';
import type { SnowLift } from '../../../Types/trails';
import EventEmitter from '../../Core/EventEmitter';
import { raySphere } from '../../Systems/Archery/raySphere';
import PickupDissolve from '../../Systems/Pickups/PickupDissolve';
import { extendShader } from '../../Utils/shaderPatch';
import PointGrid from '../../World/Placement/PointGrid';
import type WaterFoam from '../../World/Water/WaterFoam';
import Goldcap from './Goldcap';
import { useVertexRoughness } from './vertexRoughness';

export default class Forage implements Huntable {
  private static readonly GROUND = {
    kind: 0,
    sub: 1,
    variant: 2,
    x: 3,
    y: 4,
    z: 5,
    yaw: 6,
  };
  private static readonly APPLE = {
    x: 0,
    hangY: 1,
    z: 2,
    groundY: 3,
    size: 4,
    yaw: 5,
  };
  private static readonly COCONUT = {
    onSand: 0,
    x: 1,
    y: 2,
    z: 3,
    landX: 4,
    landY: 5,
    landZ: 6,
    yaw: 7,
  };
  private static readonly HOLD = { palm: 0, x: 1, y: 2, z: 3 };
  private static readonly SAVE_PREFIX = 'forage:';
  private static readonly GOLDCAP_MODEL = 'mushroom_goldcap_0';
  private static readonly SNOW_STEP = 0.05; // of its opacity
  private static readonly DISSOLVE_MARGIN = 0.05;
  private static readonly MAX_FLOAT_STEP = 1 / 30;

  private readonly spots: ForageSpot[];
  private readonly grid: PointGrid;
  private readonly cooldownUntil: Map<number, number>; // spot → epoch ms it grows back
  private readonly drawn: Set<number>;
  private readonly falling: Set<number>;
  private readonly afloat: Set<number>;
  private readonly foam: WaterFoam | null;
  private readonly material: THREE.MeshStandardMaterial;
  private readonly matrix: THREE.Matrix4;
  private readonly position: THREE.Vector3;
  private readonly rotation: THREE.Quaternion;
  private readonly euler: THREE.Euler;
  private readonly size: THREE.Vector3;
  private readonly centre: THREE.Vector3;
  private readonly bounds: THREE.Box3;
  private readonly dissolve: PickupDissolve;
  private dissolving: number;
  private scanTime: number;
  private floatTime: number;
  private readonly snowLift: SnowLift;
  private readonly carryPalm: ForageSetup['carryPalm'];
  private readonly snowOpacity: () => number;
  private snowShown: number; // opacity the drawn food was last lifted for

  public readonly hitEffect = 'none';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = null;
  public readonly events: EventEmitter<ForageEvents>;
  public readonly mesh: THREE.BatchedMesh;
  public readonly goldcap: Goldcap;

  public constructor(setup: ForageSetup) {
    const [
      ground = new Float32Array(),
      apples = new Float32Array(),
      gold = new Float32Array(),
      coconuts = new Float32Array(),
    ] = setup.placement.types;
    const { fieldCount } = setup.placement;
    const geometries = Forage.collectGeometries(setup.model);
    this.dissolve = new PickupDissolve();
    this.dissolving = -1;
    this.snowLift = setup.snowLift;
    this.snowOpacity = setup.snowOpacity;
    this.carryPalm = setup.carryPalm;
    this.snowShown = 0;
    this.bounds = new THREE.Box3();
    this.material = Forage.createMaterial(this.dissolve);
    this.mesh = Forage.createMesh(geometries, this.material);
    const ids = Forage.addGeometries(this.mesh, geometries);
    this.spots = [
      ...Forage.createGroundSpots(ground, fieldCount, ids),
      ...Forage.createApples(apples, fieldCount, ids),
      ...Forage.createCoconuts(coconuts, fieldCount, ids, setup.coconutHolds),
    ];
    this.grid = Forage.createGrid(this.spots);
    this.cooldownUntil = new Map();
    this.drawn = new Set();
    this.falling = new Set();
    this.afloat = new Set();
    this.foam = setup.foam;
    this.matrix = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.rotation = new THREE.Quaternion();
    this.euler = new THREE.Euler();
    this.size = new THREE.Vector3();
    this.centre = new THREE.Vector3();
    this.scanTime = 0;
    this.floatTime = 0;
    this.events = new EventEmitter();
    const goldGeometry = geometries.get(Forage.GOLDCAP_MODEL);
    if (!goldGeometry) throw new Error('Forage model has no Goldcap');
    this.goldcap = new Goldcap(
      gold,
      fieldCount,
      goldGeometry,
      setup.saved,
      setup.day,
      setup.groundHeight,
    );
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.mesh, this.goldcap.group);
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Forage.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get saveState(): ForageSave {
    return this.goldcap.saveState;
  }

  public get spotCount(): number {
    return this.spots.length;
  }

  public get drawnCount(): number {
    return this.drawn.size;
  }

  public get goneCount(): number {
    return this.spots.filter((spot) => spot.state === FORAGE_STATE.gone).length;
  }

  public set castShadow(on: boolean) {
    this.mesh.castShadow = on;
    this.goldcap.castShadow = on;
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (spot?.state !== FORAGE_STATE.ready || spot.isHanging) continue;
      visit(spot.x, spot.y, spot.z);
    }
    this.goldcap.forEachGlint(visit);
  }

  public forEachReady(visit: (spot: ForageSpot) => void): void {
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (spot?.state === FORAGE_STATE.ready) visit(spot);
    }
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    const spot = this.findBest(
      feet,
      within,
      ({ x, z }) => (x - feet.x) ** 2 + (z - feet.z) ** 2,
    );
    if (!spot) return null;
    return { kind: 'food', id: spot.food, x: spot.x, y: spot.y, z: spot.z };
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.goldcap.canCollect(feet) || this.nearestPickable(feet) >= 0;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const land = this.goldcap.tryCollect(feet);
    if (land >= 0) {
      this.events.emit('goldcapPicked', land);
      this.events.emit('picked', 'mushroom_goldcap');
      return true;
    }
    const index = this.nearestPickable(feet);
    const spot = this.spots[index];
    if (!spot) return false;
    if (this.dissolving >= 0) this.hide(this.dissolving);
    spot.state = FORAGE_STATE.gone;
    this.startDissolve(index, spot);
    this.cooldownUntil.set(
      index,
      Date.now() + FORAGE.respawn[spot.item] * 1000,
    );
    this.events.emit('picked', spot.food);
    return true;
  }

  public findBest(
    feet: THREE.Vector3,
    radius: number,
    score: (spot: ForageSpot, distanceSq: number) => number,
  ): ForageSpot | null {
    let best: ForageSpot | null = null;
    let bestScore = Infinity;
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (!spot || !this.isPickable(spot)) continue;
      const distanceSq = (spot.x - feet.x) ** 2 + (spot.z - feet.z) ** 2;
      if (distanceSq > radius * radius) continue;
      const value = score(spot, distanceSq);
      if (value >= bestScore) continue;
      bestScore = value;
      best = spot;
    }
    return best;
  }

  public isPickable(spot: ForageSpot): boolean {
    return spot.state === FORAGE_STATE.ready && !spot.isHanging;
  }

  public fill(feet: THREE.Vector3): void {
    this.scan(feet, Infinity);
  }

  public growAll(): void {
    this.cooldownUntil.clear();
    for (const [index, spot] of this.spots.entries()) {
      if (spot.state === FORAGE_STATE.ready) continue;
      this.hide(index);
      this.regrow(spot);
    }
    this.goldcap.growAll();
    this.scanTime = 0;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (!spot?.isHanging) continue;
      if (spot.state !== FORAGE_STATE.ready) continue;
      this.centre.set(spot.x, spot.y, spot.z);
      const distance = raySphere(
        origin,
        direction,
        length,
        this.centre,
        FORAGE.hitRadius[spot.item === 'coconut' ? 'coconut' : 'apple'],
      );
      if (distance < 0 || (found && distance >= hit.distance)) continue;
      found = true;
      hit.index = index;
      hit.distance = distance;
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number): void {
    const spot = this.spots[index];
    if (!spot?.isHanging || spot.state !== FORAGE_STATE.ready) return;
    spot.state = FORAGE_STATE.falling;
    spot.fallX = spot.x;
    spot.fallY = spot.y;
    spot.fallZ = spot.z;
    spot.fallSpeed = 0;
    this.falling.add(index);
    if (spot.item === 'coconut') return;
    this.events.emit('shaken', this.position.set(spot.x, spot.y, spot.z));
  }

  public getPose(): number {
    return -1;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    this.swayCoconuts();
    for (const index of this.falling) this.fall(index, delta);
    this.floatTime += delta;
    for (const index of this.afloat) this.float(index, delta);
    if (this.dissolve.update(delta)) this.hide(this.dissolving);
    this.goldcap.update(delta, feet);
    this.followSnow();
    if ((this.scanTime -= delta) > 0) return;
    this.scanTime = FORAGE.scanEvery;
    this.scan(feet, FORAGE.showBudget);
  }

  public destroy(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.material.dispose();
    this.goldcap.destroy();
    this.events.destroy();
  }

  private static collectGeometries(
    model: ForageSetup['model'],
  ): Map<string, THREE.BufferGeometry> {
    const geometries = new Map<string, THREE.BufferGeometry>();
    model.scene.traverse((child) => {
      if (child instanceof THREE.Mesh)
        geometries.set(child.name, (child as THREE.Mesh).geometry);
    });
    return geometries;
  }

  private static createMaterial(
    dissolve: PickupDissolve,
  ): THREE.MeshStandardMaterial {
    const material = new THREE.MeshStandardMaterial({
      name: 'forage',
      vertexColors: true,
      roughness: 1,
      metalness: 0,
    });
    useVertexRoughness(material);
    extendShader(material, 'pickupDissolve', (shader) => {
      dissolve.patch(shader);
    });
    return material;
  }

  private static createMesh(
    geometries: Map<string, THREE.BufferGeometry>,
    material: THREE.Material,
  ): THREE.BatchedMesh {
    let vertices = 0;
    let indices = 0;
    for (const [name, geometry] of geometries) {
      if (name.startsWith(Forage.GOLDCAP_MODEL)) continue;
      vertices += geometry.getAttribute('position').count;
      indices += geometry.index?.count ?? 0;
    }
    const mesh = new THREE.BatchedMesh(
      FORAGE.capacity,
      vertices,
      indices,
      material,
    );
    mesh.name = 'Forage';
    mesh.frustumCulled = false;
    mesh.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(),
      TERRAIN.islandRadius,
    );
    mesh.castShadow = FORAGE.castShadow;
    mesh.receiveShadow = true;
    return mesh;
  }

  private static addGeometries(
    mesh: THREE.BatchedMesh,
    geometries: Map<string, THREE.BufferGeometry>,
  ): Map<string, number> {
    const ids = new Map<string, number>();
    for (const [name, geometry] of geometries) {
      if (!name.startsWith(Forage.GOLDCAP_MODEL))
        ids.set(name, mesh.addGeometry(geometry));
    }
    return ids;
  }

  private static createGroundSpots(
    rows: Float32Array,
    fieldCount: number,
    ids: Map<string, number>,
  ): ForageSpot[] {
    const fields = Forage.GROUND;
    const spots: ForageSpot[] = [];
    for (let row = 0; row < rows.length; row += fieldCount) {
      const kind = (rows[row + fields.kind] ?? 0) as ForageKind;
      const sub = rows[row + fields.sub] ?? 0;
      const [item, food, model] = Forage.describe(
        kind,
        sub,
        rows[row + fields.variant] ?? 0,
      );
      const y = rows[row + fields.y] ?? 0;
      spots.push(
        Forage.createSpot(
          item,
          food,
          Forage.geometryId(ids, model),
          ids.get(`${model}_far`) ?? Forage.geometryId(ids, model),
          {
            x: rows[row + fields.x] ?? 0,
            z: rows[row + fields.z] ?? 0,
            landX: rows[row + fields.x] ?? 0,
            landZ: rows[row + fields.z] ?? 0,
            growsHanging: false,
            hold: null,
            groundY: y,
            homeY: y,
            yaw: rows[row + fields.yaw] ?? 0,
            scale: FORAGE.scale[item],
          },
        ),
      );
    }
    return spots;
  }

  private static createApples(
    rows: Float32Array,
    fieldCount: number,
    ids: Map<string, number>,
  ): ForageSpot[] {
    const fields = Forage.APPLE;
    const geometry = Forage.geometryId(ids, 'apple');
    const farGeometry = ids.get('apple_far') ?? geometry;
    const spots: ForageSpot[] = [];
    for (let row = 0; row < rows.length; row += fieldCount) {
      spots.push(
        Forage.createSpot('apple', 'apple', geometry, farGeometry, {
          x: rows[row + fields.x] ?? 0,
          z: rows[row + fields.z] ?? 0,
          landX: rows[row + fields.x] ?? 0,
          landZ: rows[row + fields.z] ?? 0,
          growsHanging: true,
          hold: null,
          groundY: rows[row + fields.groundY] ?? 0,
          homeY: rows[row + fields.hangY] ?? 0,
          yaw: rows[row + fields.yaw] ?? 0,
          scale: FORAGE.scale.apple * (rows[row + fields.size] ?? 1),
        }),
      );
    }
    return spots;
  }

  private static createCoconuts(
    rows: Float32Array,
    fieldCount: number,
    ids: Map<string, number>,
    holds: PlacementSet,
  ): ForageSpot[] {
    const fields = Forage.COCONUT;
    const geometry = Forage.geometryId(ids, 'coconut');
    const farGeometry = ids.get('coconut_far') ?? geometry;
    const spots: ForageSpot[] = [];
    for (let row = 0; row < rows.length; row += fieldCount) {
      const x = rows[row + fields.x] ?? 0;
      const y = rows[row + fields.y] ?? 0;
      const z = rows[row + fields.z] ?? 0;
      const onSand = rows[row + fields.onSand] === 1;
      spots.push(
        Forage.createSpot('coconut', 'coconut', geometry, farGeometry, {
          x,
          z,
          landX: onSand ? x : (rows[row + fields.landX] ?? 0),
          landZ: onSand ? z : (rows[row + fields.landZ] ?? 0),
          groundY: onSand ? y : (rows[row + fields.landY] ?? 0),
          homeY: y,
          growsHanging: !onSand,
          hold: Forage.createHold(holds, row / fieldCount),
          yaw: rows[row + fields.yaw] ?? 0,
          scale: FORAGE.scale.coconut,
        }),
      );
    }
    return spots;
  }

  private static createHold(
    { types, fieldCount }: PlacementSet,
    coconut: number,
  ): PalmHold | null {
    const fields = Forage.HOLD;
    const rows = types[0] ?? new Float32Array();
    const row = coconut * fieldCount;
    const palm = rows[row + fields.palm] ?? -1;
    if (palm < 0) return null;
    return {
      palm,
      rest: new THREE.Vector3(
        rows[row + fields.x],
        rows[row + fields.y],
        rows[row + fields.z],
      ),
    };
  }

  private static describe(
    kind: ForageKind,
    sub: number,
    variant: number,
  ): readonly [ForageItem, string, string] {
    switch (kind) {
      case FORAGE_KIND.mushroom: {
        const species = FORAGE.species[sub] ?? 'hearthcap';
        return [
          'mushroom',
          `mushroom_${species}`,
          `mushroom_${species}_${String(variant)}`,
        ];
      }
      case FORAGE_KIND.pineCone:
        return ['pineCone', 'pineCone', 'pinecone'];
      case FORAGE_KIND.berries: {
        const berry = FORAGE.berries[sub] ?? 'red';
        return ['berries', `berries_${berry}`, `berries_${berry}`];
      }
    }
  }

  private static geometryId(ids: Map<string, number>, model: string): number {
    const id = ids.get(model);
    if (id === undefined) throw new Error(`Forage model ${model} missing`);
    return id;
  }

  private static createSpot(
    item: ForageItem,
    food: string,
    geometry: number,
    farGeometry: number,
    place: Pick<
      ForageSpot,
      | 'x'
      | 'z'
      | 'landX'
      | 'landZ'
      | 'growsHanging'
      | 'hold'
      | 'groundY'
      | 'homeY'
      | 'yaw'
      | 'scale'
    >,
  ): ForageSpot {
    return {
      item,
      food,
      geometry,
      farGeometry,
      ...place,
      hangX: place.x,
      hangZ: place.z,
      y: place.homeY,
      fallX: place.x,
      fallY: place.homeY,
      fallZ: place.z,
      fallSpeed: 0,
      tumble: 0,
      state: FORAGE_STATE.ready,
      isHanging: place.growsHanging,
      isAfloat: false,
      isNear: false,
      instance: -1,
    };
  }

  private static createGrid(spots: readonly ForageSpot[]): PointGrid {
    const positions = new Float32Array(spots.length * 2);
    spots.forEach((spot, index) => {
      positions[index * 2] = spot.x;
      positions[index * 2 + 1] = spot.z;
    });
    return new PointGrid(positions, FORAGE.cellSize);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Forage.SAVE_PREFIX) || until <= now) continue;
      const index = Number(key.slice(Forage.SAVE_PREFIX.length));
      const spot = this.spots[index];
      if (!spot) continue;
      spot.state = FORAGE_STATE.gone;
      this.cooldownUntil.set(index, until);
    }
  }

  private scan(feet: THREE.Vector3, budget: number): void {
    const keep = FORAGE.activeRadius + FORAGE.hideMargin;
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (!spot || spot.state === FORAGE_STATE.falling) continue;
      const distance = (spot.x - feet.x) ** 2 + (spot.z - feet.z) ** 2;
      if (distance > keep * keep) this.hide(index);
      else this.setDetail(spot, distance);
    }
    let left = budget;
    const now = Date.now();
    this.grid.forEachNear(feet.x, feet.z, FORAGE.activeRadius, (index) => {
      if (left <= 0 || this.drawn.has(index)) return;
      const spot = this.spots[index];
      if (!spot) return;
      if (spot.state === FORAGE_STATE.gone) {
        if ((this.cooldownUntil.get(index) ?? 0) > now) return;
        this.cooldownUntil.delete(index);
        this.regrow(spot);
      }
      if (!this.show(index, feet)) return;
      left--;
    });
    if (left <= 0) this.scanTime = FORAGE.scanEvery * 0.25;
  }

  private regrow(spot: ForageSpot): void {
    spot.state = FORAGE_STATE.ready;
    spot.isHanging = spot.growsHanging;
    spot.isAfloat = false;
    spot.x = spot.hangX;
    spot.z = spot.hangZ;
    spot.y = spot.homeY;
    spot.fallSpeed = 0;
  }

  private show(index: number, feet: THREE.Vector3): boolean {
    const spot = this.spots[index];
    if (!spot || spot.instance >= 0) return false;
    if (this.mesh.instanceCount >= this.mesh.maxInstanceCount) return false;
    const distance = (spot.x - feet.x) ** 2 + (spot.z - feet.z) ** 2;
    spot.isNear = distance < FORAGE.detailNear * FORAGE.detailNear;
    spot.instance = this.mesh.addInstance(
      spot.isNear ? spot.geometry : spot.farGeometry,
    );
    spot.tumble = 0;
    this.sway(spot);
    this.drawn.add(index);
    if (spot.isAfloat) this.afloat.add(index);
    this.write(spot);
    return true;
  }

  private setDetail(spot: ForageSpot, distance: number): void {
    const { detailNear, detailFar } = FORAGE;
    if (!spot.isNear && distance < detailNear * detailNear) {
      spot.isNear = true;
      this.mesh.setGeometryIdAt(spot.instance, spot.geometry);
    } else if (spot.isNear && distance > detailFar * detailFar) {
      spot.isNear = false;
      this.mesh.setGeometryIdAt(spot.instance, spot.farGeometry);
    }
  }

  private hide(index: number): void {
    const spot = this.spots[index];
    if (!spot || spot.instance < 0) return;
    if (index === this.dissolving) {
      this.dissolve.stop();
      this.dissolve.instance = -1;
      this.dissolving = -1;
    }
    this.mesh.deleteInstance(spot.instance);
    spot.instance = -1;
    this.drawn.delete(index);
    this.falling.delete(index);
    this.afloat.delete(index);
  }

  private startDissolve(index: number, spot: ForageSpot): void {
    if (spot.instance < 0) return;
    this.mesh.getBoundingBoxAt(
      spot.isNear ? spot.geometry : spot.farGeometry,
      this.bounds,
    );
    this.bounds.getSize(this.size);
    const reach =
      Math.max(this.size.x, this.size.y, this.size.z) * spot.scale +
      Forage.DISSOLVE_MARGIN;
    const base = spot.y + FORAGE.lift[spot.item] + this.snowUnder(spot);
    this.dissolving = index;
    this.dissolve.instance = spot.instance;
    this.dissolve.start(base - reach, base + reach);
  }

  private swayCoconuts(): void {
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (spot && this.sway(spot)) this.write(spot);
    }
  }

  private sway(spot: ForageSpot): boolean {
    const { hold, isHanging, state } = spot;
    if (!hold || !isHanging || state !== FORAGE_STATE.ready) return false;
    this.carryPalm(hold.palm, this.centre.copy(hold.rest));
    spot.x = this.centre.x;
    spot.y = this.centre.y;
    spot.z = this.centre.z;
    return true;
  }

  private fall(index: number, delta: number): void {
    const spot = this.spots[index];
    if (!spot) return;
    spot.fallSpeed += FORAGE.gravity * delta;
    spot.y -= spot.fallSpeed * delta;
    spot.tumble += FORAGE.fallSpin * delta;
    const drop = Math.max(0.1, spot.fallY - spot.groundY);
    const share = THREE.MathUtils.clamp((spot.fallY - spot.y) / drop, 0, 1);
    spot.x = THREE.MathUtils.lerp(spot.fallX, spot.landX, share);
    spot.z = THREE.MathUtils.lerp(spot.fallZ, spot.landZ, share);
    if (this.hasReachedWater(spot)) {
      this.splash(index, spot);
      return;
    }
    if (spot.y <= spot.groundY + this.snowLift(spot.x, spot.z)) {
      spot.y = spot.groundY;
      spot.state = FORAGE_STATE.ready;
      spot.isHanging = false;
      this.falling.delete(index);
      this.write(spot);
      this.events.emit('landed', { item: spot.item, point: this.position });
      return;
    }
    this.write(spot);
  }

  private hasReachedWater({ y, groundY }: ForageSpot): boolean {
    const floatY = WATER.level - FORAGE.float.draft;
    return groundY < floatY && y <= floatY;
  }

  private splash(index: number, spot: ForageSpot): void {
    const { plunge, splash } = FORAGE.float;
    const [slow, fast] = splash.speed;
    const [small, big] = splash.size;
    const size = THREE.MathUtils.mapLinear(
      THREE.MathUtils.clamp(spot.fallSpeed, slow, fast),
      slow,
      fast,
      small,
      big,
    );
    this.foam?.splash(spot.x, spot.z, size);
    spot.state = FORAGE_STATE.ready;
    spot.isHanging = false;
    spot.isAfloat = true;
    spot.fallSpeed *= plunge;
    this.falling.delete(index);
    this.afloat.add(index);
    this.write(spot);
    this.events.emit(
      'splashed',
      this.position.set(spot.x, WATER.level, spot.z),
    );
  }

  private float(index: number, delta: number): void {
    const spot = this.spots[index];
    if (spot?.state !== FORAGE_STATE.ready) return;
    const { draft, lift, drag, bob, bobRate, ring } = FORAGE.float;
    const step = Math.min(delta, Forage.MAX_FLOAT_STEP);
    const wave = Math.sin(this.floatTime * bobRate + spot.yaw) * bob;
    const target = WATER.level - draft + wave;
    spot.fallSpeed -= ((target - spot.y) * lift + spot.fallSpeed * drag) * step;
    spot.y = Math.max(spot.groundY, spot.y - spot.fallSpeed * step);
    this.write(spot);
    const turn = this.floatTime / ring.every + spot.yaw;
    const isRingDue = Math.floor(turn) > Math.floor(turn - delta / ring.every);
    if (isRingDue && spot.isNear)
      this.foam?.ring({ ...ring, x: spot.x, z: spot.z });
  }

  private followSnow(): void {
    const opacity = this.snowOpacity();
    const isSettled = opacity === 0 || opacity === 1;
    const change = Math.abs(opacity - this.snowShown);
    if (change < (isSettled ? Number.EPSILON : Forage.SNOW_STEP)) return;
    this.snowShown = opacity;
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (spot && !spot.isHanging && spot.state !== FORAGE_STATE.falling)
        this.write(spot);
    }
  }

  private snowUnder({ x, z, state, isHanging, isAfloat }: ForageSpot): number {
    const isLying = !isHanging && !isAfloat && state !== FORAGE_STATE.falling;
    return isLying ? this.snowLift(x, z) : 0;
  }

  private write(spot: ForageSpot): void {
    if (spot.instance < 0) return;
    const lift = spot.isHanging
      ? 0
      : FORAGE.lift[spot.item] + this.snowUnder(spot);
    this.position.set(spot.x, spot.y + lift, spot.z);
    const lying =
      spot.item === 'coconut' &&
      !spot.isHanging &&
      spot.state !== FORAGE_STATE.falling;
    this.rotation.setFromEuler(
      lying
        ? this.euler.set(
            FORAGE.coconutLieTilt + this.rockOf(spot),
            spot.yaw,
            0,
            'YXZ',
          )
        : this.euler.set(spot.tumble, spot.yaw, 0, 'XYZ'),
    );
    this.size.setScalar(spot.scale);
    this.mesh.setMatrixAt(
      spot.instance,
      this.matrix.compose(this.position, this.rotation, this.size),
    );
  }

  private rockOf({ isAfloat, yaw }: ForageSpot): number {
    if (!isAfloat) return 0;
    const { rock, bobRate } = FORAGE.float;
    return Math.sin(this.floatTime * bobRate * 0.8 + yaw * 2) * rock;
  }

  private nearestPickable(feet: THREE.Vector3): number {
    const reach = FORAGE.reach;
    let best = -1;
    let bestDistance = reach * reach;
    for (const index of this.drawn) {
      const spot = this.spots[index];
      if (!spot || !this.isPickable(spot)) continue;
      const distance = (spot.x - feet.x) ** 2 + (spot.z - feet.z) ** 2;
      if (
        distance >= bestDistance ||
        Math.abs(spot.y - feet.y) >= FORAGE.reachHeight
      )
        continue;
      bestDistance = distance;
      best = index;
    }
    return best;
  }
}
