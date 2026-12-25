import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { FIRE } from '../../../Config/fire';
import { HEALTH_BAR } from '../../../Config/healthBar';
import {
  PRONGHORN_ROLE,
  PRONGHORN_STATE,
  PRONGHORNS,
} from '../../../Config/pronghorns';
import { SCARE } from '../../../Config/scare';
import type { AnimalBody } from '../../../Types/animals';
import type { ArrowKind, HuntHit } from '../../../Types/archery';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { KiroPrey, KiroPreySource } from '../../../Types/kiro';
import type {
  Pronghorn,
  PronghornClip,
  PronghornClipName,
  PronghornClips,
  PronghornEvents,
  PronghornHerd,
  PronghornRole,
  PronghornState,
  PronghornsSetup,
} from '../../../Types/pronghorns';
import type { SwordBlow } from '../../../Types/sword';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';
import AnimalRig from '../Animals/AnimalRig';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import BloodDrips from '../Animals/BloodDrips';
import CorpseDissolve from '../Animals/CorpseDissolve';
import HealthBars from '../Animals/HealthBars';
import { liesLeftUp, mirrorClip } from '../Animals/mirrorClip';
import PlayerFear from '../Animals/PlayerFear';
import Scare from '../Animals/Scare';
import { standOff } from '../Animals/standOff';
import TurnBend from '../Animals/TurnBend';
import PronghornBehaviour from './PronghornBehaviour';

export default class Pronghorns
  implements Burnable, WarmUpTarget, KiroPreySource
{
  private static readonly HERD_FIELDS = { x: 0, z: 1, region: 2 };
  private static readonly ANIMAL_FIELDS = {
    x: 0,
    z: 1,
    yaw: 2,
    clipFraction: 3,
    role: 4,
    herd: 5,
    graze: 6,
  };
  private static readonly CLIP_NAMES: Readonly<
    Record<Exclude<PronghornClipName, 'deathMirrored'>, string>
  > = {
    idle: 'Idle',
    look: 'IdleLook',
    graze: 'Graze',
    walk: 'Walk',
    trot: 'Trot',
    sprint: 'Sprint',
    death: 'Death',
    lieDown: 'LieDown',
    lie: 'Lie',
    standUp: 'StandUp',
    turnLeft: 'TurnLeft',
    turnRight: 'TurnRight',
  };
  private static readonly ROOT_TRACK = /^RigRoot_\d+\.position$/; // root motion, the holder moves the body instead
  private static readonly ROOT_TURN = /^RigRoot_\d+\.quaternion$/; // turn clips' body swing, the holder yaws instead
  private static readonly MESH_NAMES: Readonly<Record<PronghornRole, string>> =
    { 0: 'PronghornBuck', 1: 'PronghornDoe', 2: 'PronghornDoe' };
  private static readonly LEFT_SIDE = /^RigLFLeg1/; // bones that tell the left flank from the right
  private static readonly RIGHT_SIDE = /^RigRFLeg1/;
  private static readonly SAVE_PREFIX = 'pronghorn:';
  private static readonly MAX_DELTA = 0.1;
  private static readonly HOME_TRIES = 12;
  private static readonly HOME_SPREAD = 8;
  private static readonly REST_PITCH = 0.5;
  private static readonly FIRST_REST = { min: 20, range: 120 };

  private readonly heightField: HeightField;
  private readonly behaviour: PronghornBehaviour;
  private readonly rig: AnimalRig;
  private readonly clips: PronghornClips;
  private readonly hitPoints: readonly THREE.Vector3[];
  private readonly buck: THREE.MeshStandardMaterial;
  private readonly doe: THREE.MeshStandardMaterial;
  private readonly animals: Pronghorn[];
  private readonly herds: PronghornHerd[];
  private readonly dead: Set<Pronghorn>;
  private readonly cooldownUntil: Map<number, number>; // animal → epoch ms it respawns
  private readonly fear: PlayerFear;
  private readonly dissolve: CorpseDissolve<Pronghorn>;
  private readonly snowLift: () => number;
  private readonly hour: () => number;
  private readonly bloodPools: BloodPoolSpawner;
  private readonly healthBars: HealthBars;
  private readonly drips: BloodDrips;
  private readonly heads: THREE.Object3D[];
  private readonly deathLeftUp: boolean; // the death clip leaves the left flank facing up
  private readonly flanks: [THREE.Object3D, THREE.Object3D][];
  private readonly side: THREE.Vector3;
  private readonly bodyRay: THREE.Raycaster; // an arrow that clips a hit sphere must still meet the hide
  private readonly bodyHits: THREE.Intersection[];
  private readonly pelvises: THREE.Object3D[]; // pelvis bone per animal, the arrows in it ride this so they fall with the body
  private readonly centre: THREE.Vector3;
  private readonly feet: THREE.Vector3; // Inyo's last position, the threat an arrow alarms a herd about
  private readonly scareSpot: Scare;
  private readonly predator: { x: number; z: number; radius: number }; // Kiro on a hunt, radius 0 when none
  private frame: number;

  public readonly burnLook = FIRE.animals.looks.pronghorn;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = PRONGHORNS.arrowSeatDepth;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<PronghornEvents>;

  public constructor(setup: PronghornsSetup) {
    this.heightField = setup.heightField;
    this.snowLift = setup.snowLift;
    this.hour = setup.hour;
    this.bloodPools = setup.bloodPools;
    const { scene, animations } = setup.model;
    const clips = Pronghorns.readClips(scene, animations);
    this.clips = {
      ...clips,
      deathMirrored: {
        clip: mirrorClip(
          scene,
          clips.death.clip,
          Pronghorns.LEFT_SIDE,
          Pronghorns.RIGHT_SIDE,
        ),
        speed: 0,
      },
    };
    this.deathLeftUp = liesLeftUp(
      scene,
      clips.death.clip,
      Pronghorns.LEFT_SIDE,
      Pronghorns.RIGHT_SIDE,
    );
    this.rig = new AnimalRig({
      scene,
      clip: this.clips.idle.clip,
      headBones: /^RigHead/,
      length: PRONGHORNS.length,
    });
    this.clips = Pronghorns.scaleClips(this.clips, this.rig.scale);
    this.behaviour = new PronghornBehaviour(
      setup.heightField,
      setup.navGrid,
      setup.regions,
      this.clips,
    );
    const fallback = new THREE.Vector3(0, this.rig.height * 0.6, 0);
    this.hitPoints = [
      this.rig.bodyPoint([/^RigPelvis/]) ?? fallback,
      this.rig.bodyPoint([/^RigChest/]) ?? fallback,
    ];
    this.buck = Pronghorns.skin(setup.buck);
    this.doe = Pronghorns.skin(setup.doe);
    this.root = new THREE.Group();
    this.root.name = 'Pronghorns';
    this.herds = [];
    this.animals = [];
    this.dead = new Set();
    this.cooldownUntil = new Map();
    this.fear = new PlayerFear();
    this.dissolve = new CorpseDissolve();
    this.events = new EventEmitter();
    this.healthBars = new HealthBars(setup.scene, HEALTH_BAR);
    this.drips = new BloodDrips(
      setup.scene,
      BLOOD.drips,
      setup.heightField,
      setup.snowLift,
    );
    this.heads = [];
    this.pelvises = [];
    this.flanks = [];
    this.side = new THREE.Vector3();
    this.bodyRay = new THREE.Raycaster();
    this.bodyHits = [];
    this.centre = new THREE.Vector3();
    this.feet = new THREE.Vector3();
    this.scareSpot = new Scare();
    this.predator = { x: 0, z: 0, radius: 0 };
    this.frame = 0;
    this.createHerds(setup);
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.root);
  }

  public get animalCount(): number {
    return this.animals.length;
  }

  public get herdCount(): number {
    return this.herds.length;
  }

  public get activeHerds(): number {
    return this.herds.filter((herd) => herd.isActive).length;
  }

  public get shownAnimals(): number {
    return this.root.children.length;
  }

  public get aliveAnimals(): number {
    return this.animals.filter(
      (animal) => animal.clock.state <= PRONGHORN_STATE.flee,
    ).length;
  }

  public get fearRadius(): number {
    return this.fear.radius(PRONGHORNS.fearRadius);
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Pronghorns.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.animals.map((animal) => animal.holder);
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.setCooldown(nearest, PRONGHORNS.respawnTime);
    this.dissolve.startOn(nearest, nearest.holder, nearest.meshes);
    this.events.emit('caught', nearest.role);
    return true;
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const animal of this.animals) {
      if (animal.clock.state <= PRONGHORN_STATE.flee) continue;
      this.respawn(animal);
    }
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const alive = this.animals.filter(
      (animal) => animal.clock.state <= PRONGHORN_STATE.flee,
    );
    return standOff(alive, from, distance, this.heightField, out);
  }

  public hideHealthBars(): void {
    this.healthBars.hide();
  }

  public setWarmUp(stage: WarmUpStage): void {
    for (const role of [PRONGHORN_ROLE.buck, PRONGHORN_ROLE.doe]) {
      const animal = this.animals.find((each) => each.role === role);
      if (!animal) continue;
      showBody(
        this.root,
        animal.holder,
        stage !== 'off' || animal.herd.isActive,
      );
      if (stage === 'dissolve') this.dissolve.prime(animal.meshes);
    }
    if (stage !== 'dissolve') this.dissolve.stop();
    this.healthBars.setWarmUp(stage !== 'off');
    this.drips.setWarmUp(stage !== 'off');
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const herd of this.herds) {
      if (!herd.isActive) continue;
      for (const animal of herd.members) {
        if (animal.clock.state > PRONGHORN_STATE.flee) continue;
        const radius = PRONGHORNS.hitRadius * animal.scale;
        let near = Infinity;
        for (const point of this.hitPoints) {
          this.worldPoint(animal, point, this.centre);
          const distance = raySphere(
            origin,
            direction,
            length,
            this.centre,
            radius,
          );
          if (distance >= 0) near = Math.min(near, distance);
        }
        if (near === Infinity || (found && near >= hit.distance)) continue;
        const body = this.bodyDistance(
          animal,
          origin,
          direction,
          near + radius * 2,
        );
        if (body < 0 || (found && body >= hit.distance)) continue;
        found = true;
        hit.index = animal.index;
        hit.distance = body;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number, kind: ArrowKind): void {
    const animal = this.animals[index];
    if (!animal || animal.clock.state > PRONGHORN_STATE.flee) return;
    this.wound(animal, kind === 'poison' ? PRONGHORNS.hitsToKill : 1);
  }

  public slash(blow: SwordBlow, out: THREE.Vector3): boolean {
    for (const herd of this.herds) {
      if (!herd.isActive) continue;
      for (const animal of herd.members) {
        if (
          animal.clock.state > PRONGHORN_STATE.flee ||
          animal.lastBlow === blow.id
        )
          continue;
        const radius = PRONGHORNS.bladeRadius * animal.scale;
        const isCut = this.hitPoints.some((point) =>
          bladeTouches(blow, this.worldPoint(animal, point, out), radius),
        );
        if (!isCut) continue;
        animal.lastBlow = blow.id;
        this.wound(animal, Math.ceil(blow.hits));
        return true;
      }
    }
    return false;
  }

  public liveNear(x: number, z: number, radius: number, out: KiroPrey[]): void {
    const squared = radius * radius;
    for (const herd of this.herds) {
      if (!herd.isActive) continue;
      for (const animal of herd.members) {
        if (animal.clock.state > PRONGHORN_STATE.flee) continue;
        if ((animal.x - x) ** 2 + (animal.z - z) ** 2 < squared)
          out.push(animal);
      }
    }
  }

  public isLive(prey: KiroPrey): boolean {
    const animal = this.animals[prey.index];
    return (
      !!animal &&
      animal.herd.isActive &&
      animal.clock.state <= PRONGHORN_STATE.flee
    );
  }

  public killBy(prey: KiroPrey): void {
    const animal = this.animals[prey.index];
    if (!animal || animal.clock.state > PRONGHORN_STATE.flee) return;
    animal.woundTime = 0;
    animal.hits = PRONGHORNS.hitsToKill;
    this.die(animal);
  }

  public isCorpse(prey: KiroPrey): boolean {
    const state = this.animals[prey.index]?.clock.state;
    return state === PRONGHORN_STATE.dying || state === PRONGHORN_STATE.dead;
  }

  public scare(x: number, z: number, radius: number): void {
    this.scareSpot.start(x, z, radius);
    for (const herd of this.herds) {
      if (!herd.isActive || herd.isFleeing) continue;
      const isNear = herd.members.some(
        (animal) =>
          animal.clock.state <= PRONGHORN_STATE.flee &&
          Math.hypot(animal.x - x, animal.z - z) < radius,
      );
      if (isNear) this.behaviour.startAlarm(herd, x, z, true);
    }
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const herd of this.herds) {
      if (!herd.isActive) continue;
      for (const animal of herd.members)
        if (animal.clock.state <= PRONGHORN_STATE.flee)
          visit(animal.index, animal);
    }
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const animal = this.animals[index];
    if (
      !animal ||
      animal.clock.state === PRONGHORN_STATE.gone ||
      !animal.herd.isActive
    )
      return false;
    const pelvis = this.pelvises[index] ?? animal.holder;
    pelvis.getWorldPosition(out.centre);
    out.centre.x = animal.x;
    out.centre.z = animal.z;
    out.yaw = animal.yaw;
    out.scale = animal.scale;
    out.isAlive = animal.clock.state <= PRONGHORN_STATE.flee;
    return true;
  }

  public panic(index: number): void {
    const animal = this.animals[index];
    if (animal) this.scare(animal.x, animal.z, SCARE.radius.pronghorns);
  }

  public scorch(index: number): void {
    const animal = this.animals[index];
    if (!animal || animal.clock.state > PRONGHORN_STATE.flee) return;
    if (animal.hits < PRONGHORNS.hitsToKill - 1) this.wound(animal, 1);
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
    const animal = this.animals[index];
    if (!animal || animal.clock.state === PRONGHORN_STATE.gone) return -1;
    if (!animal.holder.parent) return -1;
    const pelvis = this.pelvises[index] ?? animal.holder;
    pelvis.getWorldPosition(position);
    pelvis.getWorldQuaternion(quaternion);
    return animal.scale;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, Pronghorns.MAX_DELTA);
    this.frame++;
    if (this.dissolve.update(step)) this.finishCollect();
    this.fear.update(step, feet);
    this.feet.copy(feet);
    this.scareSpot.update(step);
    const fearRadius = this.fear.radius(PRONGHORNS.fearRadius);
    const { streaming, night } = PRONGHORNS;
    const hour = this.hour();
    const isNight = hour >= night.start || hour < night.end;

    for (const herd of this.herds) {
      const herdDistance = (herd.x - feet.x) ** 2 + (herd.z - feet.z) ** 2;
      const active = wantsActive(herd.isActive, herdDistance, streaming);
      if (active !== herd.isActive) this.setHerdActive(herd, active);
      if (!herd.isActive) continue;
      const isKiro = this.isKiroNearer(herd, feet);
      const isScared =
        !isKiro && herd.isFleeing && this.scareSpot.reaches(herd.x, herd.z);
      const other = isScared ? this.scareSpot : feet;
      const threatX = isKiro ? this.predator.x : other.x;
      const threatZ = isKiro ? this.predator.z : other.z;
      this.behaviour.updateHerd(
        herd,
        step,
        threatX,
        threatZ,
        isKiro ? Math.max(fearRadius, this.predator.radius) : fearRadius,
        this.fear.level > PRONGHORNS.panicLevel,
        isNight,
      );

      for (const animal of herd.members) {
        if (animal.clock.state <= PRONGHORN_STATE.flee) {
          this.behaviour.update(animal, step, threatX, threatZ);
        }
      }
      this.separate(herd);
      for (const animal of herd.members) {
        const { state } = animal.clock;
        if (state === PRONGHORN_STATE.gone) continue;
        this.place(animal);
        const distance = (animal.x - feet.x) ** 2 + (animal.z - feet.z) ** 2;
        const pending = animal.animationTime + step;
        animal.animationTime = tickMixer(
          animal.mixer,
          pending,
          distance,
          this.frame + animal.index,
          streaming,
        );
        this.updateWound(animal, state, step);
        if (animal.animationTime === 0 && state <= PRONGHORN_STATE.flee) {
          animal.bend.update(
            pending,
            animal.yaw,
            animal.look,
            animal.pivotDuration > 0 ? 0 : 1,
          );
        }
      }
    }

    this.healthBars.update(step);
    this.drips.update(step);
    if (this.dead.size > 0) this.updateDead(step, feet);
  }

  public destroy(): void {
    this.dissolve.destroy();
    this.healthBars.destroy();
    this.drips.destroy();
    for (const animal of this.animals) {
      animal.mixer.stopAllAction();
      animal.mixer.uncacheRoot(animal.model);
    }
    this.root.removeFromParent();
    this.buck.dispose();
    this.doe.dispose();
    this.events.destroy();
  }

  private isKiroNearer(herd: PronghornHerd, feet: THREE.Vector3): boolean {
    const { predator } = this;
    return (
      predator.radius > 0 &&
      (predator.x - herd.x) ** 2 + (predator.z - herd.z) ** 2 <
        (feet.x - herd.x) ** 2 + (feet.z - herd.z) ** 2
    );
  }

  private wound(animal: Pronghorn, hits: number): void {
    animal.woundTime = 0;
    animal.hits = Math.min(PRONGHORNS.hitsToKill, animal.hits + hits);
    if (animal.hits < PRONGHORNS.hitsToKill) {
      this.behaviour.startAlarm(animal.herd, this.feet.x, this.feet.z, true);
      this.bleed(animal, 0.5);
      return;
    }
    this.die(animal);
  }

  private die(animal: Pronghorn): void {
    const { herd } = animal;
    enterState(animal.clock, PRONGHORN_STATE.dying);
    animal.timer = this.clips.death.clip.duration;
    animal.speed = 0;
    animal.pitch = this.restPitch(animal);
    this.behaviour.play(
      animal,
      this.shotFromLeft(animal) === this.deathLeftUp
        ? 'death'
        : 'deathMirrored',
      1,
      true,
    );
    this.behaviour.startAlarm(herd, this.feet.x, this.feet.z, true);
    this.dead.add(animal);
    this.bleed(animal, 1);
    this.setCooldown(
      animal,
      animal.timer + PRONGHORNS.corpseTime + PRONGHORNS.respawnTime,
    );
  }

  private separate(herd: PronghornHerd): void {
    const { members } = herd;
    for (let i = 0; i < members.length; i++) {
      const first = members[i];
      if (!first || !Pronghorns.canShove(first)) continue;
      for (let j = i + 1; j < members.length; j++) {
        const second = members[j];
        if (!second || second.clock.state > PRONGHORN_STATE.flee) continue;
        const gap = (PRONGHORNS.separation * (first.scale + second.scale)) / 2;
        const toX = second.x - first.x;
        const toZ = second.z - first.z;
        const distanceSquared = toX * toX + toZ * toZ;
        if (distanceSquared >= gap * gap) continue;
        const distance = Math.sqrt(distanceSquared);
        const dirX = distance > 0 ? toX / distance : Math.sin(first.yaw);
        const dirZ = distance > 0 ? toZ / distance : Math.cos(first.yaw);
        const secondMoves = Pronghorns.canShove(second);
        const push = (gap - distance) * (secondMoves ? 0.5 : 1);
        this.shove(first, -dirX * push, -dirZ * push);
        if (secondMoves) this.shove(second, dirX * push, dirZ * push);
      }
    }
  }

  private shove(animal: Pronghorn, byX: number, byZ: number): void {
    const x = animal.x + byX;
    const z = animal.z + byZ;
    if (!this.behaviour.passable(x, z, animal.herd.region)) return;
    animal.x = x;
    animal.z = z;
    animal.y = this.heightField.getHeight(x, z);
  }

  private static canShove(animal: Pronghorn): boolean {
    const { state } = animal.clock;
    return state <= PRONGHORN_STATE.flee && state !== PRONGHORN_STATE.rest;
  }

  private updateDead(delta: number, feet: THREE.Vector3): void {
    for (const animal of this.dead) {
      animal.timer -= delta;
      switch (animal.clock.state) {
        case PRONGHORN_STATE.dying:
          if (animal.timer <= 0) {
            enterState(animal.clock, PRONGHORN_STATE.dead);
            animal.timer = PRONGHORNS.corpseTime;
          }
          break;
        case PRONGHORN_STATE.dead:
          if (animal.timer <= 0) this.hide(animal);
          break;
        case PRONGHORN_STATE.gone: {
          if (animal.timer > 0) break;
          const { herd } = animal;
          const away = PRONGHORNS.respawnMinDistance;
          if (
            (herd.homeX - feet.x) ** 2 + (herd.homeZ - feet.z) ** 2 >
            away * away
          ) {
            this.respawn(animal);
          }
          break;
        }
        case PRONGHORN_STATE.graze:
        case PRONGHORN_STATE.walk:
        case PRONGHORN_STATE.rest:
        case PRONGHORN_STATE.alert:
        case PRONGHORN_STATE.flee:
          break;
      }
    }
  }

  private setHerdActive(herd: PronghornHerd, active: boolean): void {
    herd.isActive = active;
    for (const animal of herd.members) {
      showBody(
        this.root,
        animal.holder,
        active && animal.clock.state !== PRONGHORN_STATE.gone,
      );
    }
  }

  private place(animal: Pronghorn): void {
    const { state } = animal.clock;
    const lying =
      state === PRONGHORN_STATE.dying || state === PRONGHORN_STATE.dead;
    animal.holder.position.set(animal.x, animal.y + this.snowLift(), animal.z);
    const limping =
      animal.hits > 0 && state <= PRONGHORN_STATE.flee && animal.speed > 0.1;
    animal.holder.rotation.set(
      lying ? animal.pitch : 0,
      animal.yaw,
      limping ? Math.sin(animal.limpPhase) * PRONGHORNS.limp.roll : 0,
    );
  }

  private bodyDistance(
    animal: Pronghorn,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    far: number,
  ): number {
    this.bodyRay.set(origin, direction);
    this.bodyRay.far = far;
    let nearest = -1;
    for (const mesh of animal.meshes) {
      this.bodyHits.length = 0;
      this.bodyRay.intersectObject(mesh, false, this.bodyHits);
      const distance = this.bodyHits[0]?.distance;
      if (distance !== undefined && (nearest < 0 || distance < nearest)) {
        nearest = distance;
      }
    }
    return nearest;
  }

  private shotFromLeft(animal: Pronghorn): boolean {
    const [left, right] = this.flanks[animal.index] ?? [];
    if (!left || !right) return this.deathLeftUp;
    left.getWorldPosition(this.side);
    right.getWorldPosition(this.centre);
    this.side.sub(this.centre);
    return (
      (this.feet.x - animal.x) * this.side.x +
        (this.feet.z - animal.z) * this.side.z >
      0
    );
  }

  private updateWound(
    animal: Pronghorn,
    state: PronghornState,
    delta: number,
  ): void {
    if (animal.hits > 0 && state <= PRONGHORN_STATE.flee) {
      animal.woundTime += delta;
      if (animal.woundTime > PRONGHORNS.heal.recover) {
        animal.hits = 0;
        animal.dripDistance = 0;
      }
    }
    const wounded = animal.hits > 0 && state <= PRONGHORN_STATE.flee;
    const head = this.heads[animal.index];
    if (head && animal.hits > 0)
      this.healthBars.show(
        animal.index,
        head,
        wounded ? 1 - animal.hits / PRONGHORNS.hitsToKill : 0,
      );
    if (
      !wounded ||
      animal.woundTime > PRONGHORNS.heal.bleed ||
      animal.dripDistance < 0
    ) {
      return;
    }
    const { drips } = BLOOD;
    animal.dripDistance = -THREE.MathUtils.randFloat(
      drips.spacing.min,
      drips.spacing.max,
    );
    const count = Math.random() < drips.pairChance ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const side =
        THREE.MathUtils.randFloatSpread(2 * drips.scatter) * animal.scale;
      this.drips.drop(
        animal.x + Math.cos(animal.yaw) * side,
        animal.z - Math.sin(animal.yaw) * side,
        animal.scale,
      );
    }
  }

  private restPitch(animal: Pronghorn): number {
    const half = (PRONGHORNS.length * animal.scale) / 2;
    const forwardX = Math.sin(animal.yaw) * half;
    const forwardZ = Math.cos(animal.yaw) * half;
    const front = this.heightField.getHeight(
      animal.x + forwardX,
      animal.z + forwardZ,
    );
    const back = this.heightField.getHeight(
      animal.x - forwardX,
      animal.z - forwardZ,
    );
    return THREE.MathUtils.clamp(
      -Math.atan2(front - back, half * 2),
      -Pronghorns.REST_PITCH,
      Pronghorns.REST_PITCH,
    );
  }

  private hide(animal: Pronghorn): void {
    enterState(animal.clock, PRONGHORN_STATE.gone);
    animal.timer = PRONGHORNS.respawnTime;
    showBody(this.root, animal.holder, false);
  }

  private respawn(animal: Pronghorn): void {
    if (animal === this.dissolve.body) this.finishCollect();
    this.cooldownUntil.delete(animal.index);
    const { herd } = animal;
    for (let i = 0; i < Pronghorns.HOME_TRIES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * Pronghorns.HOME_SPREAD;
      const x = herd.homeX + Math.cos(angle) * distance;
      const z = herd.homeZ + Math.sin(angle) * distance;
      const last = i === Pronghorns.HOME_TRIES - 1;
      if (!last && !this.behaviour.walkable(x, z, herd.region)) continue;
      animal.x = x;
      animal.z = z;
      break;
    }
    animal.y = this.heightField.getHeight(animal.x, animal.z);
    animal.speed = 0;
    animal.yawVelocity = 0;
    animal.headingX = Number.NaN;
    animal.look = 0;
    animal.pivotDuration = 0;
    animal.bend.reset();
    animal.hits = 0;
    animal.limpPhase = 0;
    animal.dripDistance = 0;
    animal.wantsRest = false;
    animal.mixer.stopAllAction();
    animal.current = null;
    this.behaviour.startGrazing(animal);
    this.place(animal);
    showBody(this.root, animal.holder, herd.isActive);
    this.dead.delete(animal);
  }

  private finishCollect(): void {
    const animal = this.dissolve.body;
    if (!animal) return;
    this.dissolve.stop();
    if (animal.clock.state === PRONGHORN_STATE.dead) this.hide(animal);
  }

  private setCooldown(animal: Pronghorn, time: number): void {
    this.cooldownUntil.set(animal.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Pronghorns.SAVE_PREFIX) || until <= now) continue;
      const animal =
        this.animals[Number(key.slice(Pronghorns.SAVE_PREFIX.length))];
      if (!animal) continue;
      this.cooldownUntil.set(animal.index, until);
      enterState(animal.clock, PRONGHORN_STATE.gone);
      animal.timer = (until - now) / 1000;
      this.dead.add(animal);
    }
  }

  private bleed(animal: Pronghorn, share: number): void {
    const blood = BLOOD.pronghorn;
    let x = 0;
    let z = 0;
    for (const point of this.hitPoints) {
      this.worldPoint(animal, point, this.centre);
      x += this.centre.x / this.hitPoints.length;
      z += this.centre.z / this.hitPoints.length;
    }
    this.bloodPools.spawn({
      x,
      z,
      size: blood.size * share * animal.scale,
      growTime: blood.growTime,
      linger: blood.linger,
      fade: blood.fade,
      holdWhile: () =>
        animal.clock.state === PRONGHORN_STATE.dying ||
        animal.clock.state === PRONGHORN_STATE.dead,
    });
  }

  private worldPoint(
    animal: Pronghorn,
    local: THREE.Vector3,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    const cos = Math.cos(animal.yaw);
    const sin = Math.sin(animal.yaw);
    const { scale } = animal;
    return out.set(
      animal.x + (local.x * cos + local.z * sin) * scale,
      animal.y + local.y * scale,
      animal.z + (-local.x * sin + local.z * cos) * scale,
    );
  }

  private createHerds(setup: PronghornsSetup): void {
    const { fieldCount } = setup.placement;
    const herdRows = setup.placement.types[0] ?? new Float32Array();
    const animalRows = setup.placement.types[1] ?? new Float32Array();
    const herdFields = Pronghorns.HERD_FIELDS;
    for (let i = 0; i * fieldCount < herdRows.length; i++) {
      const row = herdRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const x = row[herdFields.x] ?? 0;
      const z = row[herdFields.z] ?? 0;
      this.herds.push({
        homeX: x,
        homeZ: z,
        region: row[herdFields.region] ?? 0,
        members: [],
        isActive: false,
        x,
        z,
        driftX: x,
        driftZ: z,
        driftTimer: 0,
        lookout: null,
        lookoutTimer: 0,
        restTimer: rollRange(Pronghorns.FIRST_REST),
        isResting: false,
        isFleeing: false,
        isPanicked: false,
        isWatching: false,
        fleeX: x,
        fleeZ: z,
        fleeTimer: 0,
        calmTimer: 0,
      });
    }
    const fields = Pronghorns.ANIMAL_FIELDS;
    for (let i = 0; i * fieldCount < animalRows.length; i++) {
      const row = animalRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const herd = this.herds[row[fields.herd] ?? 0];
      if (!herd) continue;
      const role = Pronghorns.toRole(row[fields.role] ?? 1);
      const animal = this.createAnimal(herd, role, row, fields);
      herd.members.push(animal);
      this.animals.push(animal);
    }
    for (const herd of this.herds) {
      const mother =
        herd.members.find((each) => each.role === PRONGHORN_ROLE.doe) ?? null;
      for (const animal of herd.members) {
        if (animal.role === PRONGHORN_ROLE.fawn) animal.mother = mother;
      }
    }
  }

  private createAnimal(
    herd: PronghornHerd,
    role: PronghornRole,
    row: Float32Array,
    fields: typeof Pronghorns.ANIMAL_FIELDS,
  ): Pronghorn {
    const body = this.createBody(role);
    const scale = role === PRONGHORN_ROLE.fawn ? PRONGHORNS.fawnScale : 1;
    body.holder.scale.setScalar(scale);
    const actions = {} as Record<PronghornClipName, THREE.AnimationAction>;
    for (const name of Object.keys(this.clips) as PronghornClipName[]) {
      actions[name] = body.mixer.clipAction(this.clips[name].clip);
    }
    const animal: Pronghorn = {
      ...body,
      index: this.animals.length,
      herd,
      role,
      scale,
      actions,
      clock: createStateClock<PronghornState>(PRONGHORN_STATE.graze),
      bend: new TurnBend(body.model, PRONGHORNS.bend),
      mother: null,
      current: null,
      x: row[fields.x] ?? 0,
      y: 0,
      z: row[fields.z] ?? 0,
      yaw: row[fields.yaw] ?? 0,
      yawVelocity: 0,
      headingX: Number.NaN,
      headingZ: Number.NaN,
      pitch: 0,
      speed: 0,
      timer: 0,
      restPhase: 0,
      slotAngle: 0,
      slotDistance: 0,
      slotTimer: 0,
      hits: 0,
      lastBlow: 0,
      react: 0,
      wantsRest: false,
      animationTime: 0,
      woundTime: 0,
      weavePhase: 0,
      limpPhase: 0,
      dripDistance: 0,
      glance: 0,
      look: 0,
      pivotFrom: 0,
      pivotBy: 0,
      pivotTime: 0,
      pivotDuration: 0,
      pivotState: PRONGHORN_STATE.graze,
    };
    let head: THREE.Object3D = animal.holder;
    animal.model.traverse((child) => {
      if (head === animal.holder && child.name.startsWith('RigHead'))
        head = child;
    });
    this.heads.push(head);
    let leftLeg: THREE.Object3D = animal.holder;
    let rightLeg: THREE.Object3D = animal.holder;
    animal.model.traverse((child) => {
      if (Pronghorns.LEFT_SIDE.test(child.name)) leftLeg = child;
      if (Pronghorns.RIGHT_SIDE.test(child.name)) rightLeg = child;
    });
    this.flanks.push([leftLeg, rightLeg]);
    this.pelvises.push(
      animal.model.getObjectByName('RigPelvis_02') ?? animal.holder,
    );
    animal.y = this.heightField.getHeight(animal.x, animal.z);
    this.behaviour.startGrazing(animal);
    animal.timer = row[fields.graze] ?? 1;
    if (animal.current) {
      animal.current.time =
        (row[fields.clipFraction] ?? 0) * animal.current.getClip().duration;
    }
    this.place(animal);
    return animal;
  }

  private createBody(role: PronghornRole): AnimalBody {
    const material = role === PRONGHORN_ROLE.buck ? this.buck : this.doe;
    const body = this.rig.createBody(() => material);
    const keep = Pronghorns.MESH_NAMES[role];
    const meshes = body.meshes.filter((mesh) => {
      if (mesh.name === keep) return true;
      mesh.removeFromParent();
      return false;
    });
    return { ...body, meshes };
  }

  private static readClips(
    scene: THREE.Object3D,
    animations: readonly THREE.AnimationClip[],
  ): PronghornClips {
    scene.updateMatrixWorld(true);
    const rootBone = scene.getObjectByName('RigRoot_01');
    const unit = rootBone?.parent
      ? rootBone.parent.getWorldScale(new THREE.Vector3()).x
      : 1;
    const clips = {} as Record<PronghornClipName, PronghornClip>;
    for (const [name, clipName] of Object.entries(Pronghorns.CLIP_NAMES)) {
      const source = animations.find((clip) => clip.name === clipName);
      if (!source) throw new Error(`Pronghorn clip ${clipName} missing`);
      const clip = source.clone();
      const root = clip.tracks.find((track) =>
        Pronghorns.ROOT_TRACK.test(track.name),
      );
      let speed = 0;
      if (root) {
        const { values } = root;
        const last = values.length - 3;
        const travel = Math.hypot(
          (values[last] ?? 0) - (values[0] ?? 0),
          (values[last + 1] ?? 0) - (values[1] ?? 0),
          (values[last + 2] ?? 0) - (values[2] ?? 0),
        );
        speed = name === 'death' ? 0 : (travel * unit) / clip.duration;
        clip.tracks = clip.tracks.filter((track) => track !== root);
      }
      for (const track of clip.tracks) {
        if (Pronghorns.ROOT_TURN.test(track.name))
          Pronghorns.holdFirstKey(track);
      }
      clips[name as PronghornClipName] = { clip, speed };
    }
    return clips;
  }

  private static holdFirstKey(track: THREE.KeyframeTrack): void {
    const size = track.getValueSize();
    const { values } = track;
    for (let i = size; i < values.length; i++) {
      values[i] = values[i % size] ?? 0;
    }
  }

  private static scaleClips(
    clips: PronghornClips,
    scale: number,
  ): PronghornClips {
    const scaled = {} as Record<PronghornClipName, PronghornClip>;
    for (const name of Object.keys(clips) as PronghornClipName[]) {
      scaled[name] = {
        clip: clips[name].clip,
        speed: clips[name].speed * scale,
      };
    }
    return scaled;
  }

  private static toRole(value: number): PronghornRole {
    if (value === PRONGHORN_ROLE.buck) return PRONGHORN_ROLE.buck;
    if (value === PRONGHORN_ROLE.fawn) return PRONGHORN_ROLE.fawn;
    return PRONGHORN_ROLE.doe;
  }

  private static skin(map: THREE.Texture): THREE.MeshStandardMaterial {
    return new THREE.MeshStandardMaterial({
      map,
      roughness: PRONGHORNS.roughness,
      metalness: 0,
    });
  }

  private findCollectable(feet: THREE.Vector3): Pronghorn | null {
    let nearest: Pronghorn | null = null;
    let nearestDistance = PRONGHORNS.collectRadius ** 2;
    for (const animal of this.dead) {
      if (
        animal.clock.state !== PRONGHORN_STATE.dead ||
        animal === this.dissolve.body
      ) {
        continue;
      }
      const distance = (animal.x - feet.x) ** 2 + (animal.z - feet.z) ** 2;
      if (distance > nearestDistance) continue;
      nearest = animal;
      nearestDistance = distance;
    }
    return nearest;
  }
}
