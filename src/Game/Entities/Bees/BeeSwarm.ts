import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { BEE_STATE, BEES, HIVE_MOOD } from '../../../Config/bees';
import { FIRE } from '../../../Config/fire';
import flightBegin from '../../../Shaders/Patches/BeeFlight/begin.glsl';
import flightBeginNormal from '../../../Shaders/Patches/BeeFlight/beginNormal.glsl';
import flightVertexPars from '../../../Shaders/Patches/BeeFlight/vertexPars.glsl';
import type { ArrowKind, HuntHit } from '../../../Types/archery';
import type { Bee, BeeState, BeesParams, Hive } from '../../../Types/bees';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { SwordBlow } from '../../../Types/sword';
import type { FoeSpot } from '../../../Types/wolves';
import {
  createStateClock,
  enterState,
  tickState,
} from '../../Sim/Behaviour/stateMachine';
import { capTurn } from '../../Sim/Movement/turning';
import { raySphere } from '../../Systems/Archery/raySphere';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { nearestFlier } from '../../Systems/Sword/nearestFlier';
import InsectSwarm from '../../World/Insects/InsectSwarm';
import { collectMeshes } from '../../World/Placement/modelGeometry';
import type HeightField from '../../World/Terrain/HeightField';
import type HealthBars from '../Animals/HealthBars';

export default class BeeSwarm implements Burnable {
  private static readonly SEED = 2026;
  private static readonly ARRIVE_GAIN = 3;
  private static readonly RETREAT_SPEED = 0.6;
  private static readonly RETREAT_LIFT = 1;
  private static readonly FALL_DRAG = 2;
  private static readonly MIN_TURN_SPEED = 0.1;
  private static readonly FORMATION_SPEED = 1.8;

  private readonly hives: readonly Hive[];
  private readonly params: BeesParams;
  private readonly heightField: HeightField;
  private readonly onShot: (bee: number, kind: ArrowKind) => void;
  private readonly bees: Bee[];
  private readonly shown: boolean[];
  private readonly clouds: THREE.Vector3[];
  private readonly cloudVelocities: THREE.Vector3[]; // per hive, m/s
  private readonly wasAngry: boolean[];
  private readonly material: THREE.MeshLambertMaterial;
  private readonly uniforms: { uTime: THREE.IUniform<number> } & Record<
    string,
    THREE.IUniform
  >;
  private readonly target: THREE.Vector3;
  private readonly desired: THREE.Vector3;
  private readonly matrix: THREE.Matrix4;
  private readonly rotation: THREE.Quaternion;
  private readonly euler: THREE.Euler;
  private readonly size: THREE.Vector3;
  private time: number;

  public readonly burnLook = FIRE.animals.looks.bee;
  public readonly hitEffect = 'none';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = null;
  public readonly mesh: THREE.InstancedMesh;

  public constructor(
    model: GLTF,
    hives: readonly Hive[],
    params: BeesParams,
    heightField: HeightField,
    onShot: (bee: number, kind: ArrowKind) => void,
  ) {
    this.hives = hives;
    this.params = params;
    this.heightField = heightField;
    this.onShot = onShot;
    this.bees = BeeSwarm.createBees(hives.length);
    this.shown = hives.map(() => false);
    this.clouds = hives.map(() => new THREE.Vector3());
    this.cloudVelocities = hives.map(() => new THREE.Vector3());
    this.wasAngry = hives.map(() => false);
    this.target = new THREE.Vector3();
    this.desired = new THREE.Vector3();
    this.matrix = new THREE.Matrix4();
    this.rotation = new THREE.Quaternion();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.size = new THREE.Vector3(1, 1, 1);
    this.time = 0;
    this.uniforms = {
      uTime: { value: 0 },
      uFlapAngle: { value: BEES.flapAngle },
      uFlapFrequency: { value: BEES.flapFrequency },
      uWingHinge: { value: BEES.wingHinge * BEES.scale },
      uInsectLift: { value: BEES.lift },
    };
    const [source] = collectMeshes(model);
    if (!source) throw new Error('Bee model has no mesh');
    const geometry = InsectSwarm.maskedGeometry(source);
    geometry.scale(BEES.scale, BEES.scale, BEES.scale);
    this.material = this.createMaterial(
      source.material as THREE.MeshStandardMaterial,
    );
    this.mesh = new THREE.InstancedMesh(
      geometry,
      this.material,
      this.bees.length,
    );
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  public get lift(): THREE.IUniform {
    return this.uniforms.uInsectLift ?? { value: 0 };
  }

  public get aliveTotal(): number {
    return this.bees.filter((bee) => BeeSwarm.isAlive(bee)).length;
  }

  public hiveOf(bee: number): number {
    return this.bees[bee]?.hive ?? -1;
  }

  public aliveCount(hive: number): number {
    let count = 0;
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive * BEES.perHive + k];
      if (bee && BeeSwarm.isAlive(bee)) count++;
    }
    return count;
  }

  public liveIn(hive: number): number[] {
    const live: number[] = [];
    for (let k = 0; k < BEES.perHive; k++) {
      const index = hive * BEES.perHive + k;
      const bee = this.bees[index];
      if (bee && BeeSwarm.isAlive(bee)) live.push(index);
    }
    return live;
  }

  public killHive(hive: number): void {
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive * BEES.perHive + k];
      if (bee) this.killBee(bee);
    }
  }

  public killNearest(index: number, count: number): void {
    const hit = this.bees[index];
    if (!hit) return;
    const near = this.bees
      .slice(hit.hive * BEES.perHive, (hit.hive + 1) * BEES.perHive)
      .filter((bee) => bee !== hit && BeeSwarm.isAlive(bee))
      .sort(
        (a, b) =>
          a.position.distanceToSquared(hit.position) -
          b.position.distanceToSquared(hit.position),
      );
    this.killBee(hit);
    for (const bee of near.slice(0, count - 1)) this.killBee(bee);
  }

  public slash(hive: number, blow: SwordBlow): boolean {
    if (!this.shown[hive]) return false;
    let isCut = false;
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive * BEES.perHive + k];
      if (!bee || !BeeSwarm.isAlive(bee) || bee.lastBlow === blow.id) continue;
      if (!bladeTouches(blow, bee.position, BEES.bodyRadius)) continue;
      this.cut(bee, blow);
      isCut = true;
    }
    return isCut;
  }

  public foeFor(
    from: THREE.Vector3,
    within: number,
    keep: number,
    last: FoeSpot | null,
  ): THREE.Vector3 | null {
    const chasing = this.bees.filter(
      (bee) => this.shown[bee.hive] && bee.clock.state === BEE_STATE.chase,
    );
    return nearestFlier(chasing, from, within, keep, last)?.position ?? null;
  }

  public showBars(bars: HealthBars, locked: FoeSpot | null): void {
    this.bees.forEach((bee, index) => {
      const isLocked = bee.position === locked;
      if (!this.shown[bee.hive] || (bee.cuts === 0 && !isLocked)) return;
      bars.show(
        index,
        bee.position,
        BeeSwarm.isAlive(bee) ? 1 - bee.cuts / BEES.hitsToKill : 0,
        isLocked ? 'locked' : 'none',
      );
    });
  }

  public respawn(hive: number): void {
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive * BEES.perHive + k];
      if (!bee) continue;
      enterState(bee.clock, BEE_STATE.home);
      bee.cuts = 0;
    }
    this.shown[hive] = false;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (let index = 0; index < this.bees.length; index++) {
      const bee = this.bees[index];
      if (!bee || !this.shown[bee.hive] || !BeeSwarm.isAlive(bee)) continue;
      const distance = raySphere(
        origin,
        direction,
        length,
        bee.position,
        BEES.bodyRadius,
      );
      if (distance < 0 || (found && distance >= hit.distance)) continue;
      found = true;
      hit.index = index;
      hit.distance = distance;
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    this.bees.forEach((bee, index) => {
      if (this.shown[bee.hive] && BeeSwarm.isAlive(bee))
        visit(index, bee.position);
    });
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const bee = this.bees[index];
    if (!bee || !this.shown[bee.hive] || bee.clock.state === BEE_STATE.gone)
      return false;
    out.centre.copy(bee.position);
    out.yaw = 0;
    out.scale = 1;
    out.isAlive = BeeSwarm.isAlive(bee);
    return true;
  }

  public panic(index: number): void {
    this.scorch(index);
  }

  public scorch(index: number): void {
    const bee = this.bees[index];
    if (bee) this.killBee(bee);
  }

  public kill(index: number, kind: ArrowKind): void {
    const bee = this.bees[index];
    if (bee && BeeSwarm.isAlive(bee)) this.onShot(index, kind);
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const bee = this.bees[index];
    if (!bee || bee.clock.state === BEE_STATE.gone || !this.shown[bee.hive]) {
      return -1;
    }
    position.copy(bee.position);
    quaternion.copy(this.orientation(bee));
    return 1;
  }

  public update(
    delta: number,
    chest: THREE.Vector3,
    isSwimming: boolean,
    isOutside: boolean,
    canSting: boolean,
  ): boolean {
    this.time += delta;
    this.uniforms.uTime.value = this.time;
    let stung = false;
    let count = 0;
    for (const hive of this.hives) {
      const shown =
        hive.isActive && (isOutside || hive.mood === HIVE_MOOD.angry);
      if (shown && !this.shown[hive.index]) this.gather(hive);
      this.shown[hive.index] = shown;
      const angry = shown && hive.mood === HIVE_MOOD.angry;
      if (angry && !this.wasAngry[hive.index]) this.formCloud(hive);
      this.wasAngry[hive.index] = angry;
      if (!shown) continue;
      if (angry) this.moveCloud(hive, chest, isSwimming, delta);
      for (let k = 0; k < BEES.perHive; k++) {
        const bee = this.bees[hive.index * BEES.perHive + k];
        if (!bee || bee.clock.state === BEE_STATE.gone) continue;
        tickState(bee.clock, delta);
        this.fly(bee, hive, chest, delta);
        if (
          canSting &&
          !stung &&
          !isSwimming &&
          bee.clock.state === BEE_STATE.chase &&
          bee.position.distanceTo(chest) < BEES.stingReach
        ) {
          stung = true;
          this.retreat(bee, chest);
        }
        this.write(bee, count++);
      }
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
    return stung;
  }

  public destroy(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.mesh.dispose();
  }

  private fly(bee: Bee, hive: Hive, chest: THREE.Vector3, delta: number): void {
    if (bee.clock.state === BEE_STATE.falling) {
      this.fallDead(bee, delta);
      return;
    }
    const state = this.chooseState(bee, hive);
    if (state !== bee.clock.state) enterState(bee.clock, state);
    let speed: number = BEES.homeSpeed;
    if (state === BEE_STATE.chase) {
      this.chaseTarget(bee, hive);
      speed = this.params.chaseSpeed * BeeSwarm.FORMATION_SPEED;
    } else if (state === BEE_STATE.retreat) {
      this.target.copy(bee.goal);
      speed = this.params.chaseSpeed * BeeSwarm.RETREAT_SPEED;
    } else if (state === BEE_STATE.scout) {
      this.scoutTarget(bee, hive, chest);
    } else {
      this.orbitTarget(bee, hive);
    }
    this.addJitter(bee);
    this.steer(bee, speed, delta);
  }

  private chooseState(bee: Bee, hive: Hive): BeeState {
    if (
      bee.clock.state === BEE_STATE.retreat &&
      bee.clock.elapsed < BEES.retreatTime
    ) {
      return BEE_STATE.retreat;
    }
    if (hive.mood === HIVE_MOOD.angry) return BEE_STATE.chase;
    if (hive.mood === HIVE_MOOD.alert && bee.slot < BEES.scoutCount) {
      return BEE_STATE.scout;
    }
    return BEE_STATE.home;
  }

  private orbitTarget(bee: Bee, hive: Hive): void {
    const angle = bee.phase + this.time * bee.orbitSpeed;
    this.target.set(
      hive.home.x + Math.cos(angle) * bee.orbitRadius,
      hive.home.y + bee.orbitHeight + Math.sin(angle * 2) * 0.15,
      hive.home.z + Math.sin(angle) * bee.orbitRadius,
    );
  }

  private scoutTarget(bee: Bee, hive: Hive, chest: THREE.Vector3): void {
    const dx = hive.home.x - chest.x;
    const dz = hive.home.z - chest.z;
    const length = Math.hypot(dx, dz) || 1;
    const side = (bee.slot - (BEES.scoutCount - 1) * 0.5) * 0.6;
    this.target.set(
      chest.x + (dx / length) * BEES.scoutDistance - (dz / length) * side,
      chest.y + 0.2 + Math.sin(this.time * 2 + bee.phase) * 0.15,
      chest.z + (dz / length) * BEES.scoutDistance + (dx / length) * side,
    );
  }

  private chaseTarget(bee: Bee, hive: Hive): void {
    const cloud = this.clouds[hive.index] ?? hive.home;
    const angle = bee.phase + this.time * 1.5;
    this.target.set(
      cloud.x + Math.cos(angle) * BEES.chaseSpread,
      cloud.y + Math.sin(bee.phase * 1.7 + this.time) * 0.3,
      cloud.z + Math.sin(angle) * BEES.chaseSpread,
    );
  }

  private formCloud(hive: Hive): void {
    const cloud = this.clouds[hive.index];
    if (!cloud) return;
    cloud.set(0, 0, 0);
    let count = 0;
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive.index * BEES.perHive + k];
      if (!bee || !BeeSwarm.isAlive(bee)) continue;
      cloud.add(bee.position);
      count++;
    }
    if (count === 0) cloud.copy(hive.home);
    else cloud.divideScalar(count);
    this.cloudVelocities[hive.index]?.set(0, 0, 0);
  }

  private moveCloud(
    hive: Hive,
    chest: THREE.Vector3,
    isSwimming: boolean,
    delta: number,
  ): void {
    const cloud = this.clouds[hive.index];
    const velocity = this.cloudVelocities[hive.index];
    if (!cloud || !velocity) return;
    this.target.copy(chest);
    if (isSwimming) this.target.y += BEES.swimHover;
    this.moveToward(cloud, velocity, this.params.chaseSpeed, delta);
  }

  private addJitter(bee: Bee): void {
    const t = this.time * BEES.jitterRate + bee.phase;
    this.target.x += Math.sin(t) * BEES.jitter;
    this.target.y += Math.sin(t * 1.3 + 1) * BEES.jitter;
    this.target.z += Math.cos(t * 0.9) * BEES.jitter;
  }

  private steer(bee: Bee, speed: number, delta: number): void {
    this.moveToward(bee.position, bee.velocity, speed, delta);
    const floor =
      this.heightField.getHeight(bee.position.x, bee.position.z) +
      BEES.groundClearance;
    if (bee.position.y < floor) {
      bee.position.y = floor;
      bee.velocity.y = Math.max(0, bee.velocity.y);
    }
    if (Math.hypot(bee.velocity.x, bee.velocity.z) > BeeSwarm.MIN_TURN_SPEED) {
      bee.yaw = capTurn(
        bee.yaw,
        Math.atan2(bee.velocity.x, bee.velocity.z),
        BEES.turnRate * delta,
      );
    }
  }

  private moveToward(
    position: THREE.Vector3,
    velocity: THREE.Vector3,
    speed: number,
    delta: number,
  ): void {
    this.desired.subVectors(this.target, position);
    const distance = this.desired.length();
    if (distance > 1e-4) {
      this.desired.multiplyScalar(
        Math.min(speed, distance * BeeSwarm.ARRIVE_GAIN) / distance,
      );
    }
    this.desired.sub(velocity);
    const change = BEES.acceleration * delta;
    if (this.desired.lengthSq() > change * change) {
      this.desired.setLength(change);
    }
    velocity.add(this.desired);
    position.addScaledVector(velocity, delta);
  }

  private fallDead(bee: Bee, delta: number): void {
    if (bee.clock.elapsed >= BEES.deadLinger) {
      enterState(bee.clock, BEE_STATE.gone);
      return;
    }
    const drag = Math.max(0, 1 - BeeSwarm.FALL_DRAG * delta);
    bee.velocity.x *= drag;
    bee.velocity.z *= drag;
    bee.velocity.y -= BEES.gravity * delta;
    bee.position.addScaledVector(bee.velocity, delta);
    const floor = this.heightField.getHeight(bee.position.x, bee.position.z);
    if (bee.position.y < floor) {
      bee.position.y = floor;
      bee.velocity.set(0, 0, 0);
    }
  }

  private retreat(bee: Bee, chest: THREE.Vector3): void {
    const dx = bee.position.x - chest.x;
    const dz = bee.position.z - chest.z;
    const length = Math.hypot(dx, dz) || 1;
    bee.goal.set(
      bee.position.x + (dx / length) * BEES.retreatDistance,
      bee.position.y + BeeSwarm.RETREAT_LIFT,
      bee.position.z + (dz / length) * BEES.retreatDistance,
    );
    enterState(bee.clock, BEE_STATE.retreat);
  }

  private cut(bee: Bee, blow: SwordBlow): void {
    bee.lastBlow = blow.id;
    bee.cuts += Math.ceil(blow.hits);
    if (bee.cuts >= BEES.hitsToKill) {
      this.killBee(bee);
      return;
    }
    const { speed, lift } = BEES.knock;
    bee.velocity.set(
      Math.sin(blow.yaw) * speed,
      lift,
      Math.cos(blow.yaw) * speed,
    );
  }

  private killBee(bee: Bee): void {
    if (!BeeSwarm.isAlive(bee)) return;
    bee.velocity.multiplyScalar(0.3);
    enterState(bee.clock, BEE_STATE.falling);
  }

  private gather(hive: Hive): void {
    for (let k = 0; k < BEES.perHive; k++) {
      const bee = this.bees[hive.index * BEES.perHive + k];
      if (!bee) continue;
      if (!BeeSwarm.isAlive(bee)) {
        if (bee.clock.state === BEE_STATE.falling) {
          enterState(bee.clock, BEE_STATE.gone);
        }
        continue;
      }
      enterState(bee.clock, BEE_STATE.home);
      this.orbitTarget(bee, hive);
      bee.position.copy(this.target);
      bee.velocity.set(0, 0, 0);
    }
  }

  private orientation(bee: Bee): THREE.Quaternion {
    const dead = bee.clock.state === BEE_STATE.falling;
    this.euler.set(0, bee.yaw, dead ? Math.PI : 0);
    return this.rotation.setFromEuler(this.euler);
  }

  private write(bee: Bee, slot: number): void {
    this.matrix.compose(bee.position, this.orientation(bee), this.size);
    this.mesh.setMatrixAt(slot, this.matrix);
  }

  private createMaterial(
    source: THREE.MeshStandardMaterial,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: source.map,
      side: THREE.DoubleSide,
    });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${flightVertexPars}`)
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>\n${flightBeginNormal}`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>\n${flightBegin}`,
        );
      shader.fragmentShader = InsectSwarm.addLift(shader.fragmentShader);
    };
    material.customProgramCacheKey = () => 'bees';
    return material;
  }

  private static isAlive(bee: Bee): boolean {
    return bee.clock.state < BEE_STATE.falling;
  }

  private static createBees(hiveCount: number): Bee[] {
    const random = THREE.MathUtils.seededRandom;
    random(BeeSwarm.SEED);
    const { orbit } = BEES;
    const bees: Bee[] = [];
    for (let hive = 0; hive < hiveCount; hive++) {
      for (let slot = 0; slot < BEES.perHive; slot++) {
        bees.push({
          hive,
          slot,
          position: new THREE.Vector3(),
          velocity: new THREE.Vector3(),
          goal: new THREE.Vector3(),
          clock: createStateClock<BeeState>(BEE_STATE.home),
          orbitRadius: THREE.MathUtils.lerp(
            orbit.radiusMin,
            orbit.radiusMax,
            random(),
          ),
          orbitHeight: THREE.MathUtils.lerp(
            orbit.heightMin,
            orbit.heightMax,
            random(),
          ),
          orbitSpeed:
            THREE.MathUtils.lerp(orbit.speedMin, orbit.speedMax, random()) *
            (random() < 0.5 ? -1 : 1),
          phase: random() * Math.PI * 2,
          yaw: random() * Math.PI * 2,
          cuts: 0,
          lastBlow: 0,
        });
      }
    }
    return bees;
  }
}
