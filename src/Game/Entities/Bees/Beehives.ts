import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BEES, HIVE_MOOD, HIVE_STATE } from '../../../Config/bees';
import type { ArrowKind, Huntable, HuntHit } from '../../../Types/archery';
import type { Hive } from '../../../Types/bees';
import type { ItemSpot } from '../../../Types/pickups';
import type { PlacementSet } from '../../../Types/placement';
import {
  createStateClock,
  enterState,
  tickState,
} from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import PickupDissolve from '../../Systems/Pickups/PickupDissolve';
import { collectMeshes } from '../../World/Placement/modelGeometry';
import type HiveLanding from './HiveLanding';

export default class Beehives implements Huntable {
  private static readonly FIELDS = { x: 0, y: 1, z: 2, yaw: 3, groundY: 4 };
  private static readonly DISSOLVE_MARGIN = 0.05;

  private readonly landing: HiveLanding;
  private readonly onShot: (hive: number, kind: ArrowKind) => void;
  private readonly onLanded: (hive: Hive) => void;
  private readonly matrix: THREE.Matrix4;
  private readonly hiveScale: THREE.Vector3;
  private readonly dissolve: PickupDissolve;
  private collecting: Hive | null;

  public readonly hitEffect = 'none';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = null;
  public readonly hives: Hive[];
  public readonly hiveMesh: THREE.InstancedMesh;

  public constructor(
    placement: PlacementSet,
    hiveModel: GLTF,
    landing: HiveLanding,
    onShot: (hive: number, kind: ArrowKind) => void,
    onLanded: (hive: Hive) => void,
  ) {
    this.landing = landing;
    this.onShot = onShot;
    this.onLanded = onLanded;
    this.matrix = new THREE.Matrix4();
    this.hiveScale = new THREE.Vector3().setScalar(BEES.hive.scale);
    this.dissolve = new PickupDissolve();
    this.collecting = null;
    this.hives = Beehives.createHives(placement);
    this.hiveMesh = this.createMesh(hiveModel, this.hives.length);
    this.hiveMesh.castShadow = true;
    this.hiveMesh.receiveShadow = true;
    this.writeHives();
  }

  public get wholeCount(): number {
    return this.hives.filter((hive) => hive.clock.state === HIVE_STATE.hanging)
      .length;
  }

  public forEachWhole(visit: (centre: THREE.Vector3) => void): void {
    for (const hive of this.hives)
      if (hive.clock.state !== HIVE_STATE.broken) visit(hive.centre);
  }

  public drop(index: number): void {
    const hive = this.hives[index];
    if (hive?.clock.state !== HIVE_STATE.hanging) return;
    this.landing.find(hive.anchor, hive.rest);
    enterState(hive.clock, HIVE_STATE.falling);
    hive.fallSpeed = 0;
  }

  public regrow(index: number): void {
    const hive = this.hives[index];
    if (!hive) return;
    if (hive === this.collecting) this.finishCollect();
    enterState(hive.clock, HIVE_STATE.hanging);
    hive.position.copy(hive.anchor);
    hive.fallSpeed = 0;
    hive.mood = HIVE_MOOD.calm;
    hive.angerTime = 0;
    Beehives.placeCentre(hive);
  }

  public nearestItem(feet: THREE.Vector3, within: number): ItemSpot | null {
    const hive = this.nearestLanded(feet, within);
    if (!hive) return null;
    const { x, y, z } = hive.position;
    return { kind: 'food', id: 'honey', x, y, z };
  }

  public canPickUp(feet: THREE.Vector3): boolean {
    return this.nearestLanded(feet) !== null;
  }

  public tryPickUp(feet: THREE.Vector3): boolean {
    const nearest = this.nearestLanded(feet);
    if (!nearest) return false;
    this.finishCollect();
    const { scale, bottom, top } = BEES.hive;
    this.collecting = nearest;
    this.dissolve.start(
      nearest.position.y - bottom * scale - Beehives.DISSOLVE_MARGIN,
      nearest.position.y + top * scale + Beehives.DISSOLVE_MARGIN,
    );
    return true;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const hive of this.hives) {
      if (hive.clock.state === HIVE_STATE.broken) continue;
      const distance = raySphere(
        origin,
        direction,
        length,
        hive.centre,
        BEES.hive.hitRadius,
      );
      if (distance < 0 || (found && distance >= hit.distance)) continue;
      found = true;
      hit.index = hive.index;
      hit.distance = distance;
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number, kind: ArrowKind): void {
    if (this.hives[index]?.clock.state !== HIVE_STATE.hanging) return;
    this.onShot(index, kind);
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const hive = this.hives[index];
    if (!hive || hive.clock.state === HIVE_STATE.broken) return -1;
    position.copy(hive.position);
    quaternion.copy(hive.quaternion);
    return 1;
  }

  public update(delta: number): void {
    if (this.dissolve.update(delta)) this.finishCollect();
    for (const hive of this.hives) {
      tickState(hive.clock, delta);
      if (hive.clock.state === HIVE_STATE.falling) this.fall(hive, delta);
    }
    this.writeHives();
  }

  public destroy(): void {
    for (const mesh of [this.hiveMesh]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }

  private nearestLanded(
    feet: THREE.Vector3,
    within: number = BEES.honey.pickupRadius,
  ): Hive | null {
    const { pickupHeight } = BEES.honey;
    let nearest: Hive | null = null;
    let nearestDistance = within * within;
    for (const hive of this.hives) {
      if (hive.clock.state !== HIVE_STATE.landed || hive === this.collecting)
        continue;
      if (Math.abs(hive.position.y - feet.y) > pickupHeight) continue;
      const dx = hive.position.x - feet.x;
      const dz = hive.position.z - feet.z;
      const distance = dx * dx + dz * dz;
      if (distance > nearestDistance) continue;
      nearest = hive;
      nearestDistance = distance;
    }
    return nearest;
  }

  private finishCollect(): void {
    const hive = this.collecting;
    if (!hive) return;
    this.collecting = null;
    this.dissolve.stop();
    this.dissolve.instance = -1;
    enterState(hive.clock, HIVE_STATE.broken);
  }

  private fall(hive: Hive, delta: number): void {
    hive.fallSpeed += BEES.gravity * delta;
    const { anchor, position, rest } = hive;
    const floor = rest.y + BEES.hive.bottom * BEES.hive.scale;
    const y = Math.max(floor, position.y - hive.fallSpeed * delta);
    const share = anchor.y > floor ? (anchor.y - y) / (anchor.y - floor) : 1;
    position.lerpVectors(anchor, rest, share);
    position.y = y;
    if (y === floor) {
      enterState(hive.clock, HIVE_STATE.landed);
      this.onLanded(hive);
    }
    Beehives.placeCentre(hive);
  }

  private writeHives(): void {
    let count = 0;
    this.dissolve.instance = -1;
    for (const hive of this.hives) {
      if (hive.clock.state === HIVE_STATE.broken) continue;
      if (hive === this.collecting) this.dissolve.instance = count;
      this.matrix.compose(hive.position, hive.quaternion, this.hiveScale);
      this.hiveMesh.setMatrixAt(count++, this.matrix);
    }
    this.hiveMesh.count = count;
    this.hiveMesh.instanceMatrix.needsUpdate = true;
  }

  private static createHives(placement: PlacementSet): Hive[] {
    const rows = placement.types[0] ?? new Float32Array();
    const { fieldCount } = placement;
    const fields = Beehives.FIELDS;
    const up = new THREE.Vector3(0, 1, 0);
    const hives: Hive[] = [];
    for (let i = 0; i * fieldCount < rows.length; i++) {
      const row = rows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const anchor = new THREE.Vector3(
        row[fields.x],
        row[fields.y],
        row[fields.z],
      );
      const hive: Hive = {
        index: i,
        anchor,
        home: anchor
          .clone()
          .setY(anchor.y + BEES.hive.centre * BEES.hive.scale),
        centre: new THREE.Vector3(),
        position: anchor.clone(),
        quaternion: new THREE.Quaternion().setFromAxisAngle(
          up,
          row[fields.yaw] ?? 0,
        ),
        rest: anchor.clone().setY(row[fields.groundY] ?? 0),
        clock: createStateClock(HIVE_STATE.hanging),
        fallSpeed: 0,
        mood: HIVE_MOOD.calm,
        angerTime: 0,
        emptyTime: -1,
        isActive: false,
      };
      Beehives.placeCentre(hive);
      hives.push(hive);
    }
    return hives;
  }

  private static placeCentre(hive: Hive): void {
    hive.centre.copy(hive.position);
    hive.centre.y += BEES.hive.centre * BEES.hive.scale;
  }

  private createMesh(model: GLTF, count: number): THREE.InstancedMesh {
    const [source] = collectMeshes(model);
    if (!source) throw new Error('Bee model has no mesh');
    const sourceMaterial = source.material as THREE.MeshStandardMaterial;
    const material = new THREE.MeshLambertMaterial({
      map: sourceMaterial.map,
      vertexColors: source.geometry.hasAttribute('color'),
    });
    material.onBeforeCompile = (shader) => {
      this.dissolve.patch(shader);
    };
    material.customProgramCacheKey = () => 'beehive';
    const mesh = new THREE.InstancedMesh(
      source.geometry.clone(),
      material,
      Math.max(count, 1),
    );
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  }
}
