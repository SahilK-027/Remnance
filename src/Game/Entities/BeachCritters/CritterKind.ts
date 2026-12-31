import * as THREE from 'three';
import { BEACH_CRITTERS, CRITTER_STATE } from '../../../Config/beachCritters';
import { FIRE } from '../../../Config/fire';
import { SCARE } from '../../../Config/scare';
import type { HuntHit } from '../../../Types/archery';
import type {
  CrabConfig,
  Critter,
  CritterEvents,
  CritterKindName,
  CritterKindSetup,
  CritterState,
  TurtleConfig,
} from '../../../Types/beachCritters';
import type { Burnable, BurnLook, BurnSpot } from '../../../Types/fire';
import type { KiroPrey, KiroPreySource } from '../../../Types/kiro';
import type { SnowLift } from '../../../Types/trails';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import type EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import type HeightField from '../../World/Terrain/HeightField';
import AnimalRig from '../Animals/AnimalRig';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import CorpseDissolve from '../Animals/CorpseDissolve';
import Scare from '../Animals/Scare';
import { standOff } from '../Animals/standOff';
import type CritterMotion from './CritterMotion';

export default class CritterKind
  implements Burnable, WarmUpTarget, KiroPreySource
{
  private static readonly FIELDS = {
    x: 0,
    z: 1,
    yaw: 2,
    clipFraction: 3,
    homeX: 4,
    homeZ: 5,
  };
  private static readonly HOME_TRIES = 10;
  private static readonly BODY_HEIGHT = 0.45;
  private static readonly RESPAWN_SPREAD = { min: 0.7, range: 0.6 };
  private static readonly ALARM_DASH = 1;

  private readonly heightField: HeightField;
  private readonly rayCentre: THREE.Vector3;
  private readonly motion: CritterMotion;
  private readonly root: THREE.Object3D;
  private readonly rig: AnimalRig;
  private readonly materials: Map<THREE.Material, THREE.MeshStandardMaterial>; // model material → its fresh copy
  private readonly dead: Set<Critter>; // dying or dead, ticked while far too
  private readonly cooldownUntil: Map<number, number>; // critter → epoch ms it respawns
  private readonly dissolve: CorpseDissolve<Critter>;
  private readonly events: EventEmitter<CritterEvents>;
  private readonly snowLift: SnowLift;
  private readonly bodyCentre: THREE.Vector3;
  private readonly scareSpot: Scare;
  private readonly predator: { x: number; z: number; radius: number }; // Kiro on a hunt, radius 0 when none

  public readonly name: CritterKindName;
  public readonly config: CrabConfig | TurtleConfig;
  public readonly critters: Critter[];
  public readonly burnLook: BurnLook;
  public readonly hitEffect = 'blood';
  public readonly seatAtHitPoint = false;
  public readonly arrowSeatDepth: number;
  public fearRadius: number;

  public constructor(setup: CritterKindSetup, motion: CritterMotion) {
    this.name = setup.name;
    this.config = setup.config;
    this.heightField = setup.heightField;
    this.rayCentre = new THREE.Vector3();
    this.motion = motion;
    this.root = setup.root;
    this.events = setup.events;
    this.snowLift = setup.snowLift;
    this.arrowSeatDepth = setup.config.arrowSeatDepth;
    this.fearRadius = setup.config.fearRadius.walk;
    const [clip] = setup.model.animations;
    if (!clip) throw new Error(`${setup.name} has no animation clip`);
    this.rig = new AnimalRig({
      scene: setup.model.scene,
      clip,
      headBones: setup.config.headBones,
      length: setup.config.size,
    });
    this.burnLook = FIRE.animals.looks[setup.name];
    this.scareSpot = new Scare();
    this.predator = { x: 0, z: 0, radius: 0 };
    this.bodyCentre = new THREE.Vector3(
      0,
      this.rig.height * CritterKind.BODY_HEIGHT,
      0,
    );
    this.materials = new Map();
    this.dead = new Set();
    this.cooldownUntil = new Map();
    this.dissolve = new CorpseDissolve();
    this.critters = this.createCritters(setup, clip);
  }

  public get shown(): number {
    return this.critters.filter((critter) => critter.holder.parent).length;
  }

  public get alive(): number {
    return this.critters.filter(
      (critter) => critter.clock.state <= CRITTER_STATE.hide,
    ).length;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.critters.map((critter) => critter.holder);
  }

  public saveCooldowns(saved: Record<string, number>): void {
    for (const [index, until] of this.cooldownUntil) {
      saved[`${this.name}:${String(index)}`] = until;
    }
  }

  public restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    const prefix = `${this.name}:`;
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(prefix) || until <= now) continue;
      const critter = this.critters[Number(key.slice(prefix.length))];
      if (!critter) continue;
      this.cooldownUntil.set(critter.index, until);
      enterState(critter.clock, CRITTER_STATE.gone);
      critter.timer = (until - now) / 1000;
    }
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const alive = this.critters.filter(
      (critter) => critter.clock.state <= CRITTER_STATE.flee,
    );
    return standOff(alive, from, distance, this.heightField, out);
  }

  public show(critter: Critter, shown: boolean): void {
    showBody(this.root, critter.holder, shown);
  }

  public setWarmUp(stage: WarmUpStage): void {
    const [critter] = this.critters;
    if (!critter) return;
    showBody(this.root, critter.holder, stage !== 'off' || critter.isActive);
    if (stage === 'dissolve') this.dissolve.prime(critter.meshes);
    else this.dissolve.stop();
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const body of this.dead) {
      if (body.clock.state === CRITTER_STATE.dead)
        visit(body.x, body.y, body.z);
    }
  }

  public nearestCorpse(feet: THREE.Vector3): {
    critter: Critter | null;
    distance: number;
  } {
    let critter: Critter | null = null;
    let distance = BEACH_CRITTERS.collectRadius * BEACH_CRITTERS.collectRadius;
    for (const body of this.dead) {
      if (body.clock.state !== CRITTER_STATE.dead) continue;
      const away = (body.x - feet.x) ** 2 + (body.z - feet.z) ** 2;
      if (away > distance) continue;
      critter = body;
      distance = away;
    }
    return { critter, distance };
  }

  public collect(critter: Critter): void {
    this.finishCollect();
    this.dead.delete(critter);
    this.cooldownUntil.set(
      critter.index,
      Date.now() + BEACH_CRITTERS.respawnTime * 1000,
    );
    this.dissolve.startOn(critter, critter.holder, critter.meshes);
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const critter of this.critters) {
      if (critter.clock.state <= CRITTER_STATE.walk) continue;
      this.dead.delete(critter);
      this.respawn(critter);
    }
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    const centre = this.rayCentre;
    for (const critter of this.critters) {
      if (!critter.isActive || critter.clock.state > CRITTER_STATE.hide) {
        continue;
      }
      this.centreOf(critter, centre);
      const distance = raySphere(
        origin,
        direction,
        length,
        centre,
        this.config.hitRadius,
      );
      if (distance < 0 || (found && distance >= hit.distance)) continue;
      found = true;
      hit.index = critter.index;
      hit.distance = distance;
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number): void {
    const critter = this.critters[index];
    if (!critter || critter.clock.state > CRITTER_STATE.hide) return;
    enterState(critter.clock, CRITTER_STATE.dying);
    critter.timer = BEACH_CRITTERS.deathTime;
    critter.speed = 0;
    critter.sink = 0;
    critter.action.timeScale = 0;
    this.dead.add(critter);
    this.cooldownUntil.set(
      critter.index,
      Date.now() +
        (BEACH_CRITTERS.deathTime +
          BEACH_CRITTERS.corpseTime +
          BEACH_CRITTERS.respawnTime *
            (CritterKind.RESPAWN_SPREAD.min +
              CritterKind.RESPAWN_SPREAD.range)) *
          1000,
    );
    const alarm = BEACH_CRITTERS.alarmRadius;
    for (const other of this.critters) {
      if (
        other === critter ||
        !other.isActive ||
        other.clock.state > CRITTER_STATE.walk
      ) {
        continue;
      }
      if (
        (other.x - critter.x) ** 2 + (other.z - critter.z) ** 2 >
        alarm * alarm
      ) {
        continue;
      }
      const awayYaw = Math.atan2(other.x - critter.x, other.z - critter.z);
      if ('fleeTime' in this.config) {
        this.motion.dash(other, awayYaw, this.config, false);
        this.events.emit('scuttled', other);
      } else {
        enterState(other.clock, CRITTER_STATE.flee);
        other.timer = CritterKind.ALARM_DASH;
        other.moveYaw = awayYaw;
      }
    }
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const critter = this.critters[index];
    if (!critter) return -1;
    const { state } = critter.clock;
    if (state !== CRITTER_STATE.dying && state !== CRITTER_STATE.dead) {
      return -1;
    }
    critter.holder.updateMatrix();
    quaternion.copy(critter.holder.quaternion);
    position
      .copy(this.bodyCentre)
      .applyQuaternion(quaternion)
      .add(critter.holder.position);
    return 1;
  }

  public liveNear(x: number, z: number, radius: number, out: KiroPrey[]): void {
    const squared = radius * radius;
    for (const critter of this.critters) {
      if (!critter.isActive || critter.clock.state > CRITTER_STATE.flee)
        continue;
      if ((critter.x - x) ** 2 + (critter.z - z) ** 2 < squared)
        out.push(critter);
    }
  }

  public isLive(prey: KiroPrey): boolean {
    const critter = this.critters[prey.index];
    return (
      !!critter && critter.isActive && critter.clock.state <= CRITTER_STATE.hide
    );
  }

  public killBy(prey: KiroPrey): void {
    this.kill(prey.index);
  }

  public isCorpse(prey: KiroPrey): boolean {
    const state = this.critters[prey.index]?.clock.state;
    return state === CRITTER_STATE.dying || state === CRITTER_STATE.dead;
  }

  public carryTo(
    prey: KiroPrey,
    x: number,
    y: number,
    z: number,
    yaw: number,
  ): void {
    const critter = this.critters[prey.index];
    if (!critter) return;
    critter.x = x;
    critter.y = y - this.snowLift(x, z);
    critter.z = z;
    critter.yaw = yaw;
    critter.sink = 0;
    this.place(critter);
  }

  public dropHere(prey: KiroPrey): void {
    const critter = this.critters[prey.index];
    if (!critter) return;
    critter.y = this.heightField.getHeight(critter.x, critter.z);
    critter.sink = 0;
    this.place(critter);
  }

  public scare(x: number, z: number, radius: number): void {
    this.scareSpot.start(x, z, radius);
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const critter of this.critters)
      if (critter.isActive && critter.clock.state <= CRITTER_STATE.hide)
        visit(critter.index, critter);
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const critter = this.critters[index];
    if (
      !critter ||
      critter.clock.state === CRITTER_STATE.gone ||
      !critter.isActive
    )
      return false;
    this.centreOf(critter, out.centre);
    out.yaw = critter.yaw;
    out.scale = 1;
    out.isAlive = critter.clock.state <= CRITTER_STATE.hide;
    return true;
  }

  public panic(index: number): void {
    const critter = this.critters[index];
    if (!critter) return;
    this.scare(
      critter.x - Math.sin(critter.yaw),
      critter.z - Math.cos(critter.yaw),
      SCARE.fire,
    );
  }

  public scorch(index: number): void {
    this.kill(index);
  }

  public setPredator(x: number, z: number, radius: number): void {
    this.predator.x = x;
    this.predator.z = z;
    this.predator.radius = radius;
  }

  public clearPredator(): void {
    this.predator.radius = 0;
  }

  public update(delta: number, feet: THREE.Vector3, frame: number): void {
    if (this.dissolve.update(delta)) this.finishCollect();
    this.scareSpot.update(delta);
    const { streaming, respawnMinDistance } = BEACH_CRITTERS;
    const leave = streaming.activeRadius + streaming.activeMargin;
    for (const critter of this.critters) {
      const homeDistance =
        (critter.homeX - feet.x) ** 2 + (critter.homeZ - feet.z) ** 2;
      const { state } = critter.clock;
      if (state === CRITTER_STATE.dying || state === CRITTER_STATE.dead) {
        continue;
      }
      if (state === CRITTER_STATE.gone) {
        critter.timer -= delta;
        if (
          critter.timer <= 0 &&
          homeDistance > respawnMinDistance * respawnMinDistance
        ) {
          this.respawn(critter);
        }
        if (critter.isActive && homeDistance > leave * leave) {
          critter.isActive = false;
        }
        continue;
      }
      const active = wantsActive(critter.isActive, homeDistance, streaming);
      if (active !== critter.isActive) {
        critter.isActive = active;
        this.show(critter, active);
      }
      if (!active) continue;
      if (this.step(critter, delta, feet)) {
        this.goUnder(critter);
        continue;
      }
      this.place(critter);
      critter.action.timeScale = Math.min(
        this.config.maxAnimationRate,
        critter.speed / this.config.animationSpeed,
      );
      critter.animationTime = tickMixer(
        critter.mixer,
        critter.animationTime + delta,
        (critter.x - feet.x) ** 2 + (critter.z - feet.z) ** 2,
        frame + critter.index,
        streaming,
      );
    }
    if (this.dead.size > 0) this.updateDead(delta, feet, leave);
  }

  public destroy(): void {
    this.dissolve.destroy();
    for (const critter of this.critters) {
      critter.mixer.stopAllAction();
      critter.mixer.uncacheRoot(critter.model);
      this.show(critter, false);
    }
    for (const material of this.materials.values()) material.dispose();
  }

  private step(critter: Critter, delta: number, feet: THREE.Vector3): boolean {
    const { config, predator, scareSpot } = this;
    const isScared =
      scareSpot.reaches(critter.x, critter.z) &&
      Math.hypot(critter.x - feet.x, critter.z - feet.z) > this.fearRadius;
    const threat = isScared ? scareSpot : feet;
    const threatFear = isScared ? scareSpot.radius : this.fearRadius;
    let fromX = threat.x;
    let fromZ = threat.z;
    let fear = threatFear;
    if (
      predator.radius > 0 &&
      (predator.x - critter.x) ** 2 + (predator.z - critter.z) ** 2 <
        (feet.x - critter.x) ** 2 + (feet.z - critter.z) ** 2
    ) {
      fromX = predator.x;
      fromZ = predator.z;
      fear = Math.max(fear, predator.radius);
    }
    if ('fleeTime' in config) {
      const wasCalm = critter.clock.state <= CRITTER_STATE.walk;
      const isUnder = this.motion.stepCrab(
        critter,
        delta,
        fromX,
        fromZ,
        fear,
        config,
      );
      if (wasCalm && critter.clock.state > CRITTER_STATE.walk)
        this.events.emit('scuttled', critter);
      return isUnder;
    }
    return this.motion.stepTurtle(
      critter,
      delta,
      threat.x,
      threat.z,
      threatFear,
      config,
    );
  }

  private updateDead(delta: number, feet: THREE.Vector3, leave: number): void {
    for (const critter of this.dead) {
      critter.timer -= delta;
      if (critter.clock.state === CRITTER_STATE.dying) {
        const progress =
          1 - Math.max(0, critter.timer) / BEACH_CRITTERS.deathTime;
        critter.roll =
          this.config.deathRoll * THREE.MathUtils.smoothstep(progress, 0, 1);
        if (critter.timer <= 0) {
          enterState(critter.clock, CRITTER_STATE.dead);
          critter.timer = BEACH_CRITTERS.corpseTime;
        }
      } else if (critter.timer <= 0) {
        this.dead.delete(critter);
        this.goUnder(critter);
        continue;
      }
      const near =
        (critter.x - feet.x) ** 2 + (critter.z - feet.z) ** 2 < leave * leave;
      if (near !== Boolean(critter.holder.parent)) this.show(critter, near);
      if (near) this.place(critter);
    }
  }

  private goUnder(critter: Critter): void {
    enterState(critter.clock, CRITTER_STATE.gone);
    critter.speed = 0;
    critter.timer =
      BEACH_CRITTERS.respawnTime *
      (CritterKind.RESPAWN_SPREAD.min +
        Math.random() * CritterKind.RESPAWN_SPREAD.range);
    critter.action.timeScale = 0;
    this.show(critter, false);
  }

  private respawn(critter: Critter): void {
    this.cooldownUntil.delete(critter.index);
    this.placeAtHome(critter, Math.random);
    this.place(critter);
    this.show(critter, critter.isActive);
  }

  private finishCollect(): void {
    const critter = this.dissolve.body;
    if (!critter) return;
    this.dissolve.stop();
    if (critter.clock.state === CRITTER_STATE.dead) this.goUnder(critter);
  }

  private placeAtHome(critter: Critter, random: () => number): void {
    const { config } = this;
    for (let i = 0; i < CritterKind.HOME_TRIES; i++) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * config.spread;
      const x = critter.homeX + Math.cos(angle) * distance;
      const z = critter.homeZ + Math.sin(angle) * distance;
      const last = i === CritterKind.HOME_TRIES - 1;
      if (!last && !this.motion.sand(x, z, config)) continue;
      critter.x = x;
      critter.z = z;
      break;
    }
    critter.y = this.heightField.getHeight(critter.x, critter.z);
    critter.sink = 0;
    critter.roll = 0;
    critter.speed = 0;
    this.motion.rest(critter, config);
    critter.action.timeScale = 0;
  }

  private centreOf({ x, y, z, sink }: Critter, out: THREE.Vector3): void {
    out.set(x, y - sink + this.bodyCentre.y + this.snowLift(x, z), z);
  }

  private place(critter: Critter): void {
    const lift = critter.roll
      ? this.rig.height * 0.5 * (1 - Math.cos(critter.roll))
      : 0;
    critter.holder.position.set(
      critter.x,
      critter.y - critter.sink + lift + this.snowLift(critter.x, critter.z),
      critter.z,
    );
    critter.holder.rotation.set(0, critter.yaw, critter.roll);
  }

  private material(source: THREE.Material): THREE.Material {
    let copy = this.materials.get(source);
    if (copy) return copy;
    copy = new THREE.MeshStandardMaterial({
      metalness: 0,
      transparent: source.transparent,
      alphaTest: source.alphaTest,
      side: source.side,
    });
    if (source instanceof THREE.MeshStandardMaterial) {
      copy.map = source.map;
      copy.normalMap = source.normalMap;
      copy.color.copy(source.color);
      copy.roughness = Math.max(this.config.minRoughness, source.roughness);
    }
    this.materials.set(source, copy);
    return copy;
  }

  private createCritters(
    setup: CritterKindSetup,
    clip: THREE.AnimationClip,
  ): Critter[] {
    const { rows, fieldCount } = setup;
    const fields = CritterKind.FIELDS;
    const critters: Critter[] = [];
    for (let i = 0; i * fieldCount < rows.length; i++) {
      const row = rows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const body = this.rig.createBody((source) => this.material(source));
      const action = body.mixer.clipAction(clip);
      action.play();
      action.time = (row[fields.clipFraction] ?? 0) * clip.duration;
      action.timeScale = 0;
      const critter: Critter = {
        ...body,
        index: i,
        homeX: row[fields.homeX] ?? 0,
        homeZ: row[fields.homeZ] ?? 0,
        action,
        clock: createStateClock<CritterState>(CRITTER_STATE.idle),
        x: row[fields.x] ?? 0,
        y: 0,
        z: row[fields.z] ?? 0,
        sink: 0,
        yaw: row[fields.yaw] ?? 0,
        moveYaw: 0,
        speed: 0,
        roll: 0,
        timer: 0,
        targetX: 0,
        targetZ: 0,
        isActive: false,
        animationTime: 0,
      };
      critter.y = this.heightField.getHeight(critter.x, critter.z);
      this.motion.rest(critter, this.config);
      this.place(critter);
      critters.push(critter);
    }
    return critters;
  }
}
