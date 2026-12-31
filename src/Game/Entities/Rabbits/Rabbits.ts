import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { FIRE } from '../../../Config/fire';
import { RABBIT_STATE, RABBITS } from '../../../Config/rabbits';
import { SCARE } from '../../../Config/scare';
import type { HuntHit } from '../../../Types/archery';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { KiroPrey, KiroPreySource } from '../../../Types/kiro';
import type {
  Rabbit,
  RabbitEvents,
  RabbitGroup,
  RabbitState,
  RabbitsSetup,
} from '../../../Types/rabbits';
import type { SnowLift } from '../../../Types/trails';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import type { WolfPrey, WolfPreySource } from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import type HeightField from '../../World/Terrain/HeightField';
import AnimalRig from '../Animals/AnimalRig';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import CorpseDissolve from '../Animals/CorpseDissolve';
import PlayerFear from '../Animals/PlayerFear';
import Scare from '../Animals/Scare';
import { standOff } from '../Animals/standOff';
import RabbitBehaviour from './RabbitBehaviour';

export default class Rabbits
  implements Burnable, WarmUpTarget, WolfPreySource, KiroPreySource
{
  private static readonly GROUP_FIELDS = { x: 0, z: 1, region: 2 };
  private static readonly RABBIT_FIELDS = {
    x: 0,
    z: 1,
    yaw: 2,
    phase: 3,
    graze: 4,
    clipFraction: 5,
    group: 6,
  };
  private static readonly SAVE_PREFIX = 'rabbit:';
  private static readonly MAX_DELTA = 0.1;
  private static readonly HOME_TRIES = 12;
  private static readonly HOME_SPREAD = 0.5;
  private static readonly REST_PITCH = 0.6;
  private static readonly REST_CLEARANCE = 0.01;
  private static readonly RESPAWN_GRAZE = { min: 1, range: 6 };

  private readonly heightField: HeightField;
  private readonly rayCentre: THREE.Vector3;
  private readonly behaviour: RabbitBehaviour;
  private readonly rig: AnimalRig;
  private readonly bodyCentre: THREE.Vector3;
  private readonly brown: THREE.MeshStandardMaterial;
  private readonly white: THREE.MeshStandardMaterial;
  private readonly rabbits: Rabbit[];
  private readonly groups: RabbitGroup[];
  private readonly dead: Set<Rabbit>;
  private readonly unbled: Set<Rabbit>; // carried off by Kiro, the pool comes where he puts it down
  private readonly cooldownUntil: Map<number, number>; // rabbit → epoch ms it respawns
  private readonly fear: PlayerFear;
  private readonly scareSpot: Scare;
  private readonly predator: { x: number; z: number; radius: number }; // a hunting wolf, radius 0 when none
  private readonly dissolve: CorpseDissolve<Rabbit>;
  private readonly isWinter: () => boolean;
  private readonly snowLift: SnowLift;
  private readonly bloodPools: BloodPoolSpawner;
  private frame: number;

  public readonly burnLook = FIRE.animals.looks.rabbit;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = false;
  public readonly arrowSeatDepth = RABBITS.arrowSeatDepth;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<RabbitEvents>;

  public constructor(setup: RabbitsSetup) {
    this.heightField = setup.heightField;
    this.rayCentre = new THREE.Vector3();
    this.events = new EventEmitter();
    this.behaviour = new RabbitBehaviour(
      setup.heightField,
      setup.navGrid,
      setup.regions,
      this.events,
    );
    this.isWinter = setup.isWinter;
    this.snowLift = setup.snowLift;
    this.bloodPools = setup.bloodPools;
    const { idle, hop } = Rabbits.clips(setup.model.animations);
    this.rig = new AnimalRig({
      scene: setup.model.scene,
      clip: idle,
      headBones: /^Head/,
      length: RABBITS.length,
    });
    this.bodyCentre =
      this.rig.bodyPoint([/^Pelvis/, /^Chest/]) ??
      new THREE.Vector3(0, this.rig.height * 0.3, 0);
    this.brown = Rabbits.skin(setup.brown);
    this.white = Rabbits.skin(setup.white);
    this.root = new THREE.Group();
    this.root.name = 'Rabbits';
    this.groups = [];
    this.rabbits = [];
    this.dead = new Set();
    this.unbled = new Set();
    this.cooldownUntil = new Map();
    this.fear = new PlayerFear();
    this.scareSpot = new Scare();
    this.predator = { x: 0, z: 0, radius: 0 };
    this.dissolve = new CorpseDissolve();
    this.frame = 0;
    this.createRabbits(setup, idle, hop);
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.root);
  }

  public get rabbitCount(): number {
    return this.rabbits.length;
  }

  public get groupCount(): number {
    return this.groups.length;
  }

  public get activeGroups(): number {
    return this.groups.filter((group) => group.isActive).length;
  }

  public get shownRabbits(): number {
    return this.root.children.length;
  }

  public get aliveRabbits(): number {
    return this.rabbits.filter(
      (rabbit) => rabbit.clock.state <= RABBIT_STATE.flee,
    ).length;
  }

  public get fearRadius(): number {
    return this.fear.radius(RABBITS.fearRadius);
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Rabbits.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.rabbits.map((rabbit) => rabbit.holder);
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const rabbit of this.dead) {
      if (
        rabbit.clock.state !== RABBIT_STATE.dead ||
        rabbit === this.dissolve.body
      )
        continue;
      visit(rabbit.x, rabbit.y, rabbit.z);
    }
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.setCooldown(nearest, RABBITS.respawnTime);
    this.dissolve.startOn(nearest, nearest.holder, nearest.meshes);
    this.events.emit('caught', nearest.white);
    return true;
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const rabbit of this.rabbits) {
      if (rabbit.clock.state <= RABBIT_STATE.flee) continue;
      this.respawn(rabbit);
    }
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const alive = this.rabbits.filter(
      (rabbit) => rabbit.clock.state <= RABBIT_STATE.flee,
    );
    return standOff(alive, from, distance, this.heightField, out);
  }

  public setWarmUp(stage: WarmUpStage): void {
    const [rabbit] = this.rabbits;
    if (!rabbit) return;
    showBody(
      this.root,
      rabbit.holder,
      stage !== 'off' || rabbit.group.isActive,
    );
    if (stage === 'dissolve') this.dissolve.prime(rabbit.meshes);
    else this.dissolve.stop();
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    const centre = this.rayCentre;
    for (const group of this.groups) {
      if (!group.isActive) continue;
      for (const rabbit of group.members) {
        if (rabbit.clock.state > RABBIT_STATE.flee) continue;
        this.centreOf(rabbit, centre);
        const distance = raySphere(
          origin,
          direction,
          length,
          centre,
          RABBITS.hitRadius,
        );
        if (distance < 0 || (found && distance >= hit.distance)) continue;
        found = true;
        hit.index = rabbit.index;
        hit.distance = distance;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number): void {
    const rabbit = this.rabbits[index];
    if (!rabbit || rabbit.clock.state > RABBIT_STATE.flee) return;
    enterState(rabbit.clock, RABBIT_STATE.dying);
    this.events.emit('hit', {
      x: rabbit.x,
      y: this.heightField.getHeight(rabbit.x, rabbit.z),
      z: rabbit.z,
    });
    rabbit.timer = RABBITS.deathTime;
    rabbit.speed = 0;
    this.restPose(rabbit);
    rabbit.group.alarm = RABBITS.alarmTime * 2;
    this.dead.add(rabbit);
    if (!this.unbled.has(rabbit)) this.bleed(rabbit);
    this.setCooldown(
      rabbit,
      RABBITS.deathTime + RABBITS.corpseTime + RABBITS.respawnTime,
    );
  }

  public nearestLive(
    x: number,
    z: number,
    radius: number,
    region: number,
  ): Rabbit | null {
    let best: Rabbit | null = null;
    let bestDistance = radius * radius;
    for (const group of this.groups) {
      if (!group.isActive || (region >= 0 && group.region !== region)) continue;
      for (const rabbit of group.members) {
        if (rabbit.clock.state > RABBIT_STATE.flee) continue;
        const distance = (rabbit.x - x) ** 2 + (rabbit.z - z) ** 2;
        if (distance >= bestDistance) continue;
        bestDistance = distance;
        best = rabbit;
      }
    }
    return best;
  }

  public isLive(prey: WolfPrey): boolean {
    const rabbit = this.rabbits[prey.index];
    return (
      !!rabbit &&
      rabbit.clock.state <= RABBIT_STATE.flee &&
      rabbit.group.isActive
    );
  }

  public isFleeing(prey: WolfPrey): boolean {
    return this.rabbits[prey.index]?.clock.state === RABBIT_STATE.flee;
  }

  public killBy(prey: WolfPrey, isCarried = false): void {
    const rabbit = this.rabbits[prey.index];
    if (!rabbit) return;
    if (isCarried) this.unbled.add(rabbit);
    this.kill(prey.index);
  }

  public liveNear(x: number, z: number, radius: number, out: KiroPrey[]): void {
    const squared = radius * radius;
    for (const group of this.groups) {
      if (!group.isActive) continue;
      for (const rabbit of group.members) {
        if (rabbit.clock.state > RABBIT_STATE.flee) continue;
        if ((rabbit.x - x) ** 2 + (rabbit.z - z) ** 2 < squared)
          out.push(rabbit);
      }
    }
  }

  public isCorpse(prey: KiroPrey): boolean {
    const state = this.rabbits[prey.index]?.clock.state;
    return state === RABBIT_STATE.dying || state === RABBIT_STATE.dead;
  }

  public carryTo(
    prey: KiroPrey,
    x: number,
    y: number,
    z: number,
    yaw: number,
  ): void {
    const rabbit = this.rabbits[prey.index];
    if (!rabbit) return;
    rabbit.x = x;
    rabbit.z = z;
    rabbit.y = y - this.snowLift(x, z);
    rabbit.restY = rabbit.y;
    rabbit.restPitch = 0;
    rabbit.yaw = yaw;
    this.place(rabbit);
  }

  public dropHere(prey: KiroPrey): void {
    const rabbit = this.rabbits[prey.index];
    if (!rabbit) return;
    rabbit.y = this.heightField.getHeight(rabbit.x, rabbit.z);
    this.restPose(rabbit);
    this.place(rabbit);
    if (this.unbled.delete(rabbit)) this.bleed(rabbit);
  }

  public consume(prey: WolfPrey): void {
    const rabbit = this.rabbits[prey.index];
    if (!rabbit) return;
    const { state } = rabbit.clock;
    if (state !== RABBIT_STATE.dying && state !== RABBIT_STATE.dead) return;
    if (rabbit === this.dissolve.body) this.finishCollect();
    this.hide(rabbit);
    this.setCooldown(rabbit, RABBITS.respawnTime);
  }

  public scare(x: number, z: number, radius: number): void {
    this.scareSpot.start(x, z, radius);
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const group of this.groups) {
      if (!group.isActive) continue;
      for (const rabbit of group.members)
        if (rabbit.clock.state <= RABBIT_STATE.flee)
          visit(rabbit.index, rabbit);
    }
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const rabbit = this.rabbits[index];
    if (
      !rabbit ||
      rabbit.clock.state === RABBIT_STATE.gone ||
      !rabbit.group.isActive
    )
      return false;
    this.centreOf(rabbit, out.centre);
    out.yaw = rabbit.yaw;
    out.scale = 1;
    out.isAlive = rabbit.clock.state <= RABBIT_STATE.flee;
    return true;
  }

  public panic(index: number): void {
    const rabbit = this.rabbits[index];
    if (!rabbit) return;
    this.scare(
      rabbit.x - Math.sin(rabbit.yaw),
      rabbit.z - Math.cos(rabbit.yaw),
      SCARE.fire,
    );
    this.behaviour.bolt(rabbit);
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

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const rabbit = this.rabbits[index];
    if (!rabbit) return -1;
    const { state } = rabbit.clock;
    if (state !== RABBIT_STATE.dying && state !== RABBIT_STATE.dead) return -1;
    quaternion.copy(rabbit.holder.quaternion);
    position
      .copy(this.bodyCentre)
      .applyQuaternion(quaternion)
      .add(rabbit.holder.position);
    return 1;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, Rabbits.MAX_DELTA);
    this.frame++;
    if (this.dissolve.update(step)) this.finishCollect();
    this.fear.update(step, feet);
    const fearRadius = this.fear.radius(RABBITS.fearRadius);
    const { scareSpot } = this;
    scareSpot.update(step);
    const { streaming } = RABBITS;

    for (const group of this.groups) {
      const groupDistance = (group.x - feet.x) ** 2 + (group.z - feet.z) ** 2;
      const active = wantsActive(group.isActive, groupDistance, streaming);
      if (active !== group.isActive) this.setGroupActive(group, active);
      if (group.alarm > 0) group.alarm -= step;
      if (!group.isActive) continue;

      for (const rabbit of group.members) {
        const { state } = rabbit.clock;
        if (state === RABBIT_STATE.gone) continue;
        if (state <= RABBIT_STATE.flee) {
          const predator = this.predator;
          const predatorDistance =
            (rabbit.x - predator.x) ** 2 + (rabbit.z - predator.z) ** 2;
          const inyoDistance =
            (rabbit.x - feet.x) ** 2 + (rabbit.z - feet.z) ** 2;
          if (
            predator.radius > 0 &&
            predatorDistance <
              Math.min(predator.radius * predator.radius, inyoDistance)
          ) {
            this.behaviour.update(
              rabbit,
              step,
              predator.x,
              predator.z,
              predator.radius,
            );
          } else {
            const isScared =
              inyoDistance > fearRadius * fearRadius &&
              scareSpot.reaches(rabbit.x, rabbit.z);
            const threat = isScared ? scareSpot : feet;
            this.behaviour.update(
              rabbit,
              step,
              threat.x,
              threat.z,
              isScared ? scareSpot.radius : fearRadius,
            );
          }
        }
        this.place(rabbit);
        if (
          rabbit.clock.state === RABBIT_STATE.dying ||
          rabbit.clock.state === RABBIT_STATE.dead
        ) {
          continue;
        }
        const distance = (rabbit.x - feet.x) ** 2 + (rabbit.z - feet.z) ** 2;
        rabbit.animationTime = tickMixer(
          rabbit.mixer,
          rabbit.animationTime + step,
          distance,
          this.frame + rabbit.index,
          streaming,
        );
      }
    }

    if (this.dead.size > 0) this.updateDead(step, feet);
  }

  public destroy(): void {
    this.dissolve.destroy();
    for (const rabbit of this.rabbits) {
      rabbit.mixer.stopAllAction();
      rabbit.mixer.uncacheRoot(rabbit.model);
    }
    this.root.removeFromParent();
    this.brown.dispose();
    this.white.dispose();
    this.events.destroy();
  }

  private updateDead(delta: number, feet: THREE.Vector3): void {
    for (const rabbit of this.dead) {
      rabbit.timer -= delta;
      switch (rabbit.clock.state) {
        case RABBIT_STATE.dying: {
          const progress = 1 - Math.max(0, rabbit.timer) / RABBITS.deathTime;
          rabbit.roll =
            (Math.PI / 2) * THREE.MathUtils.smoothstep(progress, 0, 1);
          if (rabbit.group.isActive) this.place(rabbit);
          if (rabbit.timer <= 0) {
            enterState(rabbit.clock, RABBIT_STATE.dead);
            rabbit.timer = RABBITS.corpseTime;
          }
          break;
        }
        case RABBIT_STATE.dead:
          if (rabbit.timer <= 0) this.hide(rabbit);
          break;
        case RABBIT_STATE.gone: {
          if (rabbit.timer > 0) break;
          const { group } = rabbit;
          const away = RABBITS.respawnMinDistance;
          if ((group.x - feet.x) ** 2 + (group.z - feet.z) ** 2 > away * away) {
            this.respawn(rabbit);
          }
          break;
        }
        case RABBIT_STATE.graze:
        case RABBIT_STATE.wander:
        case RABBIT_STATE.flee:
          break;
      }
    }
  }

  private setGroupActive(group: RabbitGroup, active: boolean): void {
    group.isActive = active;
    if (active) {
      const share = this.isWinter()
        ? RABBITS.winterWhiteShare
        : RABBITS.whiteShare;
      for (const rabbit of group.members) {
        rabbit.white = Math.random() < share;
        const skin = rabbit.white ? this.white : this.brown;
        for (const mesh of rabbit.meshes) mesh.material = skin;
      }
    }
    for (const rabbit of group.members) {
      showBody(
        this.root,
        rabbit.holder,
        active && rabbit.clock.state !== RABBIT_STATE.gone,
      );
    }
  }

  private place(rabbit: Rabbit): void {
    const { state } = rabbit.clock;
    const lying = state === RABBIT_STATE.dying || state === RABBIT_STATE.dead;
    const settle = lying ? Math.min(1, rabbit.roll / (Math.PI / 2)) : 0;
    const ground = lying
      ? rabbit.y + (rabbit.restY - rabbit.y) * settle
      : rabbit.y;
    rabbit.holder.position.set(
      rabbit.x,
      ground +
        this.snowLift(rabbit.x, rabbit.z) +
        (this.rig.width / 2) * Math.sin(rabbit.roll),
      rabbit.z,
    );
    rabbit.holder.rotation.set(
      lying ? rabbit.restPitch * settle : 0,
      rabbit.yaw,
      rabbit.roll,
    );
  }

  private restPose(rabbit: Rabbit): void {
    const { heightField } = this;
    const half = RABBITS.length / 2;
    const forwardX = Math.sin(rabbit.yaw) * half;
    const forwardZ = Math.cos(rabbit.yaw) * half;
    const sideX = Math.cos(rabbit.yaw) * this.rig.width;
    const sideZ = -Math.sin(rabbit.yaw) * this.rig.width;
    const front = heightField.getHeight(
      rabbit.x + forwardX,
      rabbit.z + forwardZ,
    );
    const back = heightField.getHeight(
      rabbit.x - forwardX,
      rabbit.z - forwardZ,
    );
    rabbit.restPitch = THREE.MathUtils.clamp(
      -Math.atan2(front - back, half * 2),
      -Rabbits.REST_PITCH,
      Rabbits.REST_PITCH,
    );
    const left = heightField.getHeight(rabbit.x + sideX, rabbit.z + sideZ);
    const right = heightField.getHeight(rabbit.x - sideX, rabbit.z - sideZ);
    const centre = heightField.getHeight(rabbit.x, rabbit.z);
    rabbit.restY =
      Math.max(centre, (front + back) / 2, left, right) +
      Rabbits.REST_CLEARANCE;
  }

  private hide(rabbit: Rabbit): void {
    this.unbled.delete(rabbit);
    enterState(rabbit.clock, RABBIT_STATE.gone);
    rabbit.timer = RABBITS.respawnTime;
    showBody(this.root, rabbit.holder, false);
  }

  private respawn(rabbit: Rabbit): void {
    if (rabbit === this.dissolve.body) this.finishCollect();
    this.cooldownUntil.delete(rabbit.index);
    this.placeAtHome(rabbit, Math.random);
    this.behaviour.startGrazing(
      rabbit,
      Rabbits.RESPAWN_GRAZE.min + Math.random() * Rabbits.RESPAWN_GRAZE.range,
    );
    this.place(rabbit);
    showBody(this.root, rabbit.holder, rabbit.group.isActive);
    this.dead.delete(rabbit);
  }

  private placeAtHome(rabbit: Rabbit, random: () => number): void {
    const { group } = rabbit;
    for (let i = 0; i < Rabbits.HOME_TRIES; i++) {
      const angle = random() * Math.PI * 2;
      const distance =
        Math.sqrt(random()) * RABBITS.homeRadius * Rabbits.HOME_SPREAD;
      const x = group.x + Math.cos(angle) * distance;
      const z = group.z + Math.sin(angle) * distance;
      const last = i === Rabbits.HOME_TRIES - 1;
      if (!last && !this.behaviour.walkable(x, z, group.region)) continue;
      rabbit.x = x;
      rabbit.z = z;
      break;
    }
    rabbit.y = this.heightField.getHeight(rabbit.x, rabbit.z);
    rabbit.roll = 0;
    rabbit.speed = 0;
  }

  private finishCollect(): void {
    const rabbit = this.dissolve.body;
    if (!rabbit) return;
    this.dissolve.stop();
    if (rabbit.clock.state === RABBIT_STATE.dead) this.hide(rabbit);
  }

  private setCooldown(rabbit: Rabbit, time: number): void {
    this.cooldownUntil.set(rabbit.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Rabbits.SAVE_PREFIX) || until <= now) continue;
      const rabbit =
        this.rabbits[Number(key.slice(Rabbits.SAVE_PREFIX.length))];
      if (!rabbit) continue;
      this.cooldownUntil.set(rabbit.index, until);
      enterState(rabbit.clock, RABBIT_STATE.gone);
      rabbit.timer = (until - now) / 1000;
      this.dead.add(rabbit);
    }
  }

  private bleed(rabbit: Rabbit): void {
    const blood = BLOOD.rabbit;
    this.bloodPools.spawn({
      x: rabbit.x,
      z: rabbit.z,
      size: blood.size,
      growTime: blood.growTime,
      linger: blood.linger,
      fade: blood.fade,
      holdWhile: () =>
        rabbit.clock.state === RABBIT_STATE.dying ||
        rabbit.clock.state === RABBIT_STATE.dead,
    });
  }

  private centreOf(rabbit: Rabbit, out: THREE.Vector3): THREE.Vector3 {
    const { bodyCentre } = this;
    const cos = Math.cos(rabbit.yaw);
    const sin = Math.sin(rabbit.yaw);
    return out.set(
      rabbit.x + bodyCentre.x * cos + bodyCentre.z * sin,
      rabbit.y + bodyCentre.y + this.snowLift(rabbit.x, rabbit.z),
      rabbit.z - bodyCentre.x * sin + bodyCentre.z * cos,
    );
  }

  private createRabbits(
    setup: RabbitsSetup,
    idleClip: THREE.AnimationClip,
    hopClip: THREE.AnimationClip,
  ): void {
    const { fieldCount } = setup.placement;
    const groupRows = setup.placement.types[0] ?? new Float32Array();
    const rabbitRows = setup.placement.types[1] ?? new Float32Array();
    const groupFields = Rabbits.GROUP_FIELDS;
    for (let i = 0; i * fieldCount < groupRows.length; i++) {
      const row = groupRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      this.groups.push({
        x: row[groupFields.x] ?? 0,
        z: row[groupFields.z] ?? 0,
        region: row[groupFields.region] ?? 0,
        members: [],
        isActive: false,
        alarm: 0,
      });
    }
    const fields = Rabbits.RABBIT_FIELDS;
    for (let i = 0; i * fieldCount < rabbitRows.length; i++) {
      const row = rabbitRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const group = this.groups[row[fields.group] ?? 0];
      if (!group) continue;
      const body = this.rig.createBody(() => this.brown);
      const rabbit: Rabbit = {
        ...body,
        index: this.rabbits.length,
        group,
        idle: body.mixer.clipAction(idleClip),
        hop: body.mixer.clipAction(hopClip),
        clock: createStateClock<RabbitState>(RABBIT_STATE.graze),
        current: null,
        x: row[fields.x] ?? 0,
        y: 0,
        z: row[fields.z] ?? 0,
        yaw: row[fields.yaw] ?? 0,
        roll: 0,
        restY: 0,
        restPitch: 0,
        speed: 0,
        timer: 0,
        targetX: 0,
        targetZ: 0,
        phase: row[fields.phase] ?? 0,
        startle: 0,
        fleeTimer: 0,
        cornered: 0,
        animationTime: 0,
        white: false,
      };
      rabbit.y = this.heightField.getHeight(rabbit.x, rabbit.z);
      this.behaviour.startGrazing(rabbit, row[fields.graze] ?? 1);
      rabbit.idle.time = (row[fields.clipFraction] ?? 0) * idleClip.duration;
      this.place(rabbit);
      group.members.push(rabbit);
      this.rabbits.push(rabbit);
    }
  }

  private static clips(animations: readonly THREE.AnimationClip[]): {
    idle: THREE.AnimationClip;
    hop: THREE.AnimationClip;
  } {
    const idle = animations.find((clip) => /idle/i.test(clip.name));
    const hop = animations.find((clip) => /walk/i.test(clip.name));
    if (!idle || !hop) throw new Error('Rabbit clips missing');
    return { idle, hop };
  }

  private static skin(map: THREE.Texture): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map,
      roughness: RABBITS.roughness,
      metalness: 0,
    });
  }

  private findCollectable(feet: THREE.Vector3): Rabbit | null {
    let nearest: Rabbit | null = null;
    let nearestDistance = RABBITS.collectRadius * RABBITS.collectRadius;
    for (const rabbit of this.dead) {
      if (
        rabbit.clock.state !== RABBIT_STATE.dead ||
        rabbit === this.dissolve.body
      ) {
        continue;
      }
      const distance = (rabbit.x - feet.x) ** 2 + (rabbit.z - feet.z) ** 2;
      if (distance > nearestDistance) continue;
      nearest = rabbit;
      nearestDistance = distance;
    }
    return nearest;
  }
}
