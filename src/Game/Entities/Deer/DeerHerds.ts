import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { DEER, DEER_ROLE, DEER_STATE } from '../../../Config/deer';
import { FIRE } from '../../../Config/fire';
import { HEALTH_BAR } from '../../../Config/healthBar';
import { SCARE } from '../../../Config/scare';
import type { ArrowKind, HuntHit } from '../../../Types/archery';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type {
  Deer,
  DeerClipName,
  DeerEvents,
  DeerHerd,
  DeerRole,
  DeerSetup,
  DeerState,
} from '../../../Types/deer';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { KiroPrey, KiroPreySource } from '../../../Types/kiro';
import type { SwordBlow } from '../../../Types/sword';
import type { SnowLift } from '../../../Types/trails';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import BloodDrips from '../Animals/BloodDrips';
import ClipBeats from '../Animals/ClipBeats';
import CorpseDissolve from '../Animals/CorpseDissolve';
import HealthBars from '../Animals/HealthBars';
import PlayerFear from '../Animals/PlayerFear';
import Scare from '../Animals/Scare';
import { standOff } from '../Animals/standOff';
import TurnBend from '../Animals/TurnBend';
import DeerBehaviour from './DeerBehaviour';
import DeerBreed from './DeerBreed';

export default class DeerHerds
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
  private static readonly RUNS = ['trot', 'sprint', 'leap'] as const;
  private static readonly SAVE_PREFIX = 'deer:';
  private static readonly MAX_DELTA = 0.1;
  private static readonly HOME_TRIES = 12;
  private static readonly HOME_SPREAD = 8;
  private static readonly SIDESTEP = 0.12; // share of its speed a crowded deer drifts aside, too little to see its hooves slip
  private static readonly FIRST_REST = { min: 20, range: 120 };

  private readonly heightField: HeightField;
  private readonly behaviour: DeerBehaviour;
  private readonly breeds: Readonly<Record<'stag' | 'doe', DeerBreed>>;
  private readonly animals: Deer[];
  private readonly herds: DeerHerd[];
  private readonly dead: Set<Deer>;
  private readonly cooldownUntil: Map<number, number>; // animal → epoch ms it respawns
  private readonly fear: PlayerFear;
  private readonly dissolve: CorpseDissolve<Deer>;
  private readonly snowLift: SnowLift;
  private readonly hour: () => number;
  private readonly bloodPools: BloodPoolSpawner;
  private readonly healthBars: HealthBars;
  private readonly drips: BloodDrips;
  private readonly heads: THREE.Object3D[];
  private readonly flanks: [THREE.Object3D, THREE.Object3D][];
  private readonly hitBones: THREE.Object3D[][]; // per animal, hits follow these so a lying or grazing body is found where it shows
  private readonly side: THREE.Vector3;
  private readonly bodyRay: THREE.Raycaster; // an arrow that clips a hit sphere must still meet the hide
  private readonly bodyHits: THREE.Intersection[];
  private readonly lastBounds: THREE.Sphere;
  private readonly pelvises: THREE.Object3D[]; // pelvis bone per animal, the arrows in it ride this so they fall with the body
  private readonly centre: THREE.Vector3;
  private readonly feet: THREE.Vector3; // Inyo's last position, the threat an arrow alarms a herd about
  private readonly scareSpot: Scare;
  private readonly predator: { x: number; z: number; radius: number }; // Kiro on a hunt, radius 0 when none
  private frame: number;

  public readonly burnLook = FIRE.animals.looks.deer;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = DEER.arrowSeatDepth;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<DeerEvents>;

  public constructor(setup: DeerSetup) {
    this.heightField = setup.heightField;
    this.snowLift = setup.snowLift;
    this.hour = setup.hour;
    this.bloodPools = setup.bloodPools;
    this.breeds = {
      stag: new DeerBreed(setup.stag, DEER.breeds.stag),
      doe: new DeerBreed(setup.doe, DEER.breeds.doe),
    };
    this.events = new EventEmitter();
    this.behaviour = new DeerBehaviour(
      setup.heightField,
      setup.navGrid,
      setup.regions,
      this.events,
    );
    this.root = new THREE.Group();
    this.root.name = 'Deer';
    this.herds = [];
    this.animals = [];
    this.dead = new Set();
    this.cooldownUntil = new Map();
    this.fear = new PlayerFear();
    this.dissolve = new CorpseDissolve();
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
    this.hitBones = [];
    this.side = new THREE.Vector3();
    this.bodyRay = new THREE.Raycaster();
    this.bodyHits = [];
    this.lastBounds = new THREE.Sphere();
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
      (animal) => animal.clock.state <= DEER_STATE.flee,
    ).length;
  }

  public get fearRadius(): number {
    return this.fear.radius(DEER.fearRadius);
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${DeerHerds.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.animals.map((animal) => animal.holder);
  }

  public bodiesOf(role: DeerRole): readonly THREE.Object3D[] {
    return this.animals
      .filter((animal) => animal.role === role)
      .map((animal) => animal.holder);
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.setCooldown(nearest, DEER.respawnTime);
    this.dissolve.startOn(nearest, nearest.holder, nearest.meshes);
    this.events.emit('caught', nearest.role);
    return true;
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const animal of this.animals) {
      if (animal.clock.state <= DEER_STATE.flee) continue;
      this.respawn(animal);
    }
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const alive = this.animals.filter(
      (animal) => animal.clock.state <= DEER_STATE.flee,
    );
    return standOff(alive, from, distance, this.heightField, out);
  }

  public hideHealthBars(): void {
    this.healthBars.hide();
  }

  public setWarmUp(stage: WarmUpStage): void {
    for (const role of [DEER_ROLE.stag, DEER_ROLE.doe]) {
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
        if (animal.clock.state > DEER_STATE.flee) continue;
        const { size } = animal.breed;
        const lift = animal.leapTime > 0 ? DEER.leap.height : 0;
        const radius = (size.hitRadius + lift) * animal.scale;
        let near = Infinity;
        for (const bone of this.hitBones[animal.index] ?? []) {
          this.centre.setFromMatrixPosition(bone.matrixWorld);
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
    if (!animal || animal.clock.state > DEER_STATE.flee) return;
    this.wound(animal, kind === 'poison' ? DEER.hitsToKill : 1);
  }

  public slash(blow: SwordBlow, out: THREE.Vector3): boolean {
    for (const herd of this.herds) {
      if (!herd.isActive) continue;
      for (const animal of herd.members) {
        if (animal.clock.state > DEER_STATE.flee || animal.lastBlow === blow.id)
          continue;
        const radius = DEER.bladeRadius * animal.scale;
        const isCut = this.hitBones[animal.index]?.some((bone) =>
          bladeTouches(
            blow,
            out.setFromMatrixPosition(bone.matrixWorld),
            radius,
          ),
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
        if (animal.clock.state > DEER_STATE.flee) continue;
        if ((animal.x - x) ** 2 + (animal.z - z) ** 2 < squared)
          out.push(animal);
      }
    }
  }

  public isLive(prey: KiroPrey): boolean {
    const animal = this.animals[prey.index];
    return (
      !!animal && animal.herd.isActive && animal.clock.state <= DEER_STATE.flee
    );
  }

  public killBy(prey: KiroPrey): void {
    const animal = this.animals[prey.index];
    if (!animal || animal.clock.state > DEER_STATE.flee) return;
    animal.woundTime = 0;
    animal.hits = DEER.hitsToKill;
    this.cryOut(animal);
    this.die(animal);
  }

  public isCorpse(prey: KiroPrey): boolean {
    const state = this.animals[prey.index]?.clock.state;
    return state === DEER_STATE.dying || state === DEER_STATE.dead;
  }

  public scare(x: number, z: number, radius: number): void {
    this.scareSpot.start(x, z, radius);
    for (const herd of this.herds) {
      if (!herd.isActive || herd.isFleeing) continue;
      const isNear = herd.members.some(
        (animal) =>
          animal.clock.state <= DEER_STATE.flee &&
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
        if (animal.clock.state <= DEER_STATE.flee) visit(animal.index, animal);
    }
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const animal = this.animals[index];
    if (
      !animal ||
      animal.clock.state === DEER_STATE.gone ||
      !animal.herd.isActive
    )
      return false;
    const pelvis = this.pelvises[index] ?? animal.holder;
    pelvis.getWorldPosition(out.centre);
    out.centre.x = animal.x;
    out.centre.z = animal.z;
    out.yaw = animal.yaw;
    out.scale = animal.scale;
    out.isAlive = animal.clock.state <= DEER_STATE.flee;
    return true;
  }

  public panic(index: number): void {
    const animal = this.animals[index];
    if (animal) this.scare(animal.x, animal.z, SCARE.fire);
  }

  public scorch(index: number): void {
    const animal = this.animals[index];
    if (!animal || animal.clock.state > DEER_STATE.flee) return;
    if (animal.hits < DEER.hitsToKill - 1) this.wound(animal, 1);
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
    if (!animal || animal.clock.state === DEER_STATE.gone) return -1;
    if (!animal.holder.parent) return -1;
    const pelvis = this.pelvises[index] ?? animal.holder;
    pelvis.getWorldPosition(position);
    pelvis.getWorldQuaternion(quaternion);
    return animal.scale;
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, DeerHerds.MAX_DELTA);
    this.frame++;
    if (this.dissolve.update(step)) this.finishCollect();
    this.fear.update(step, feet);
    this.feet.copy(feet);
    this.scareSpot.update(step);
    const fearRadius = this.fear.radius(DEER.fearRadius);
    const { streaming, night } = DEER;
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
        this.fear.level > DEER.panicLevel,
        isNight,
      );

      for (const animal of herd.members) {
        if (animal.clock.state <= DEER_STATE.flee) {
          this.behaviour.update(animal, step, threatX, threatZ);
          animal.pitch = THREE.MathUtils.damp(
            animal.pitch,
            this.slopePitch(animal),
            DEER.tilt.ease,
            step,
          );
        }
      }
      this.separate(herd, step);
      for (const animal of herd.members) {
        const { state } = animal.clock;
        if (state === DEER_STATE.gone) continue;
        const distance = (animal.x - feet.x) ** 2 + (animal.z - feet.z) ** 2;
        const pending = animal.animationTime + step;
        animal.animationTime = tickMixer(
          animal.mixer,
          pending,
          distance,
          this.frame + animal.index,
          streaming,
        );
        this.beatHooves(animal);
        if (animal.animationTime === 0) this.place(animal);
        this.updateWound(animal, state, step);
        if (animal.animationTime === 0 && state <= DEER_STATE.flee) {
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
    this.breeds.stag.destroy();
    this.breeds.doe.destroy();
    this.events.destroy();
  }

  private isKiroNearer(herd: DeerHerd, feet: THREE.Vector3): boolean {
    const { predator } = this;
    return (
      predator.radius > 0 &&
      (predator.x - herd.x) ** 2 + (predator.z - herd.z) ** 2 <
        (feet.x - herd.x) ** 2 + (feet.z - herd.z) ** 2
    );
  }

  private beatHooves(animal: Deer): void {
    const { current, actions } = animal;
    const gait = DeerHerds.RUNS.find((name) => current === actions[name]);
    if (!current) return;
    if (animal.beats.hasPassed(current, gait ? DEER.gait.beats[gait] : []))
      this.events.emit('stepped', animal);
  }

  private cryOut(animal: Deer): void {
    const { role } = animal;
    this.events.emit('called', { at: animal, role, mood: 'hurt' });
  }

  private wound(animal: Deer, hits: number): void {
    this.cryOut(animal);
    animal.woundTime = 0;
    animal.hits = Math.min(DEER.hitsToKill, animal.hits + hits);
    if (animal.hits < DEER.hitsToKill) {
      this.behaviour.startAlarm(animal.herd, this.feet.x, this.feet.z, true);
      this.bleed(animal, 0.5);
      return;
    }
    this.die(animal);
  }

  private die(animal: Deer): void {
    const { herd } = animal;
    enterState(animal.clock, DEER_STATE.dying);
    animal.timer = animal.breed.clips.death.duration;
    animal.speed = 0;
    animal.pitch = this.slopePitch(animal);
    this.behaviour.play(
      animal,
      this.shotFromLeft(animal) === animal.breed.isDeathLeftUp
        ? 'death'
        : 'deathMirrored',
      { isOnce: true },
    );
    this.behaviour.startAlarm(herd, this.feet.x, this.feet.z, true);
    this.dead.add(animal);
    this.bleed(animal, 1);
    this.setCooldown(animal, animal.timer + DEER.corpseTime + DEER.respawnTime);
  }

  private separate(herd: DeerHerd, delta: number): void {
    const { members } = herd;
    for (let i = 0; i < members.length; i++) {
      const first = members[i];
      if (!first || !DeerHerds.canMove(first)) continue;
      for (let j = i + 1; j < members.length; j++) {
        const second = members[j];
        if (!second || second.clock.state > DEER_STATE.flee) continue;
        const gap = (DEER.separation * (first.scale + second.scale)) / 2;
        const toX = second.x - first.x;
        const toZ = second.z - first.z;
        const distance = Math.hypot(toX, toZ);
        if (distance >= gap) continue;
        const dirX = distance > 0 ? toX / distance : Math.sin(first.yaw);
        const dirZ = distance > 0 ? toZ / distance : Math.cos(first.yaw);
        const isStill = first.speed === 0 && second.speed === 0;
        if (isStill) {
          const mover = DeerHerds.canMove(second) ? second : first;
          this.behaviour.makeRoom(mover, mover === first ? second : first);
          continue;
        }
        this.shove(first, -dirX, -dirZ, gap - distance, delta);
        this.shove(second, dirX, dirZ, gap - distance, delta);
      }
    }
  }

  private shove(
    animal: Deer,
    dirX: number,
    dirZ: number,
    depth: number,
    delta: number,
  ): void {
    const push = Math.min(depth, animal.speed * DeerHerds.SIDESTEP * delta);
    if (push <= 0) return;
    const x = animal.x + dirX * push;
    const z = animal.z + dirZ * push;
    if (!this.behaviour.canStep(animal, x, z, animal.herd.region)) return;
    animal.x = x;
    animal.z = z;
    animal.y = this.heightField.getHeight(x, z);
  }

  private static canMove(animal: Deer): boolean {
    const { state } = animal.clock;
    return state <= DEER_STATE.flee && state !== DEER_STATE.rest;
  }

  private updateDead(delta: number, feet: THREE.Vector3): void {
    for (const animal of this.dead) {
      animal.timer -= delta;
      switch (animal.clock.state) {
        case DEER_STATE.dying:
          if (animal.timer <= 0) {
            enterState(animal.clock, DEER_STATE.dead);
            animal.timer = DEER.corpseTime;
          }
          break;
        case DEER_STATE.dead:
          if (animal.timer <= 0) this.hide(animal);
          break;
        case DEER_STATE.gone: {
          if (animal.timer > 0) break;
          const { herd } = animal;
          const away = DEER.respawnMinDistance;
          if (
            (herd.homeX - feet.x) ** 2 + (herd.homeZ - feet.z) ** 2 >
            away * away
          ) {
            this.respawn(animal);
          }
          break;
        }
        case DEER_STATE.graze:
        case DEER_STATE.walk:
        case DEER_STATE.rest:
        case DEER_STATE.alert:
        case DEER_STATE.flee:
          break;
      }
    }
  }

  private setHerdActive(herd: DeerHerd, active: boolean): void {
    herd.isActive = active;
    for (const animal of herd.members) {
      showBody(
        this.root,
        animal.holder,
        active && animal.clock.state !== DEER_STATE.gone,
      );
    }
  }

  private place(animal: Deer): void {
    const { state } = animal.clock;
    const { x, y, z } = animal;
    animal.holder.position.set(x, y + this.snowLift(x, z), z);
    const limping =
      animal.hits > 0 && state <= DEER_STATE.flee && animal.speed > 0.1;
    animal.holder.rotation.set(
      animal.pitch,
      animal.yaw,
      limping ? Math.sin(animal.limpPhase) * DEER.limp.roll : 0,
    );
  }

  private bodyDistance(
    animal: Deer,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    far: number,
  ): number {
    this.bodyRay.set(origin, direction);
    this.bodyRay.far = far;
    let nearest = -1;
    for (const mesh of animal.meshes) {
      this.bodyHits.length = 0;
      if (mesh instanceof THREE.SkinnedMesh)
        this.widenBounds(mesh as THREE.SkinnedMesh, mesh.boundingSphere);
      this.bodyRay.intersectObject(mesh, false, this.bodyHits);
      const distance = this.bodyHits[0]?.distance;
      if (distance !== undefined && (nearest < 0 || distance < nearest)) {
        nearest = distance;
      }
    }
    return nearest;
  }

  private widenBounds(
    mesh: THREE.SkinnedMesh,
    bounds: THREE.Sphere | null,
  ): void {
    if (!bounds) return;
    this.lastBounds.copy(bounds);
    mesh.computeBoundingSphere();
    bounds.union(this.lastBounds);
  }

  private shotFromLeft(animal: Deer): boolean {
    const [left, right] = this.flanks[animal.index] ?? [];
    if (!left || !right) return animal.breed.isDeathLeftUp;
    left.getWorldPosition(this.side);
    right.getWorldPosition(this.centre);
    this.side.sub(this.centre);
    return (
      (this.feet.x - animal.x) * this.side.x +
        (this.feet.z - animal.z) * this.side.z >
      0
    );
  }

  private updateWound(animal: Deer, state: DeerState, delta: number): void {
    if (animal.hits > 0 && state <= DEER_STATE.flee) {
      animal.woundTime += delta;
      if (animal.woundTime > DEER.heal.recover) {
        animal.hits = 0;
        animal.dripDistance = 0;
      }
    }
    const wounded = animal.hits > 0 && state <= DEER_STATE.flee;
    const head = this.heads[animal.index];
    if (head && animal.hits > 0)
      this.healthBars.show(
        animal.index,
        head,
        wounded ? 1 - animal.hits / DEER.hitsToKill : 0,
      );
    if (
      !wounded ||
      animal.woundTime > DEER.heal.bleed ||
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

  private slopePitch(animal: Deer): number {
    const half = (animal.breed.size.length * animal.scale) / 2;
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
      -DEER.tilt.most,
      DEER.tilt.most,
    );
  }

  private hide(animal: Deer): void {
    enterState(animal.clock, DEER_STATE.gone);
    animal.timer = DEER.respawnTime;
    showBody(this.root, animal.holder, false);
  }

  private respawn(animal: Deer): void {
    if (animal === this.dissolve.body) this.finishCollect();
    this.cooldownUntil.delete(animal.index);
    const { herd } = animal;
    for (let i = 0; i < DeerHerds.HOME_TRIES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.sqrt(Math.random()) * DeerHerds.HOME_SPREAD;
      const x = herd.homeX + Math.cos(angle) * distance;
      const z = herd.homeZ + Math.sin(angle) * distance;
      const last = i === DeerHerds.HOME_TRIES - 1;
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
    animal.hasSensed = false;
    animal.senseTime = 0;
    animal.senseWait = 0;
    animal.isWary = false;
    animal.routeStep = herd.route.length;
    animal.drink = null;
    animal.sips = 0;
    animal.pitch = this.slopePitch(animal);
    animal.travel = 0;
    animal.leapTime = 0;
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
    if (animal.clock.state === DEER_STATE.dead) this.hide(animal);
  }

  private setCooldown(animal: Deer, time: number): void {
    this.cooldownUntil.set(animal.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(DeerHerds.SAVE_PREFIX) || until <= now) continue;
      const animal =
        this.animals[Number(key.slice(DeerHerds.SAVE_PREFIX.length))];
      if (!animal) continue;
      this.cooldownUntil.set(animal.index, until);
      enterState(animal.clock, DEER_STATE.gone);
      animal.timer = (until - now) / 1000;
      this.dead.add(animal);
    }
  }

  private bleed(animal: Deer, share: number): void {
    const blood = BLOOD.deer;
    const { x, z } = this.worldPoint(animal, animal.breed.torso, this.centre);
    this.bloodPools.spawn({
      x,
      z,
      size: blood.size * share * animal.scale,
      growTime: blood.growTime,
      linger: blood.linger,
      fade: blood.fade,
      holdWhile: () =>
        animal.clock.state === DEER_STATE.dying ||
        animal.clock.state === DEER_STATE.dead,
    });
  }

  private worldPoint(
    animal: Deer,
    local: THREE.Vector3,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    const cos = Math.cos(animal.yaw);
    const sin = Math.sin(animal.yaw);
    const { scale, pitch } = animal;
    const ahead = local.z * Math.cos(pitch) + local.y * Math.sin(pitch);
    const up = local.y * Math.cos(pitch) - local.z * Math.sin(pitch);
    return out.set(
      animal.x + (local.x * cos + ahead * sin) * scale,
      animal.y + up * scale,
      animal.z + (-local.x * sin + ahead * cos) * scale,
    );
  }

  private createHerds(setup: DeerSetup): void {
    const { fieldCount } = setup.placement;
    const herdRows = setup.placement.types[0] ?? new Float32Array();
    const animalRows = setup.placement.types[1] ?? new Float32Array();
    const herdFields = DeerHerds.HERD_FIELDS;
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
        restTimer: rollRange(DeerHerds.FIRST_REST),
        isResting: false,
        isFleeing: false,
        isPanicked: false,
        isWatching: false,
        fleeX: x,
        fleeZ: z,
        fleeTimer: 0,
        calmTimer: 0,
        route: [],
        drinkTimer: rollRange(DEER.drink.every),
        callTimer: rollRange(DEER.callGap),
      });
    }
    const fields = DeerHerds.ANIMAL_FIELDS;
    for (let i = 0; i * fieldCount < animalRows.length; i++) {
      const row = animalRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const herd = this.herds[row[fields.herd] ?? 0];
      if (!herd) continue;
      const role = DeerHerds.toRole(row[fields.role] ?? 1);
      const animal = this.createAnimal(herd, role, row, fields);
      herd.members.push(animal);
      this.animals.push(animal);
    }
    for (const herd of this.herds) {
      const mother =
        herd.members.find((each) => each.role === DEER_ROLE.doe) ?? null;
      for (const animal of herd.members) {
        if (animal.role === DEER_ROLE.fawn) animal.mother = mother;
      }
    }
  }

  private createAnimal(
    herd: DeerHerd,
    role: DeerRole,
    row: Float32Array,
    fields: typeof DeerHerds.ANIMAL_FIELDS,
  ): Deer {
    const breed = role === DEER_ROLE.stag ? this.breeds.stag : this.breeds.doe;
    const body = breed.createBody();
    const scale =
      breed.size.scale * (role === DEER_ROLE.fawn ? DEER.fawnScale : 1);
    body.holder.scale.setScalar(scale);
    const actions = {} as Record<DeerClipName, THREE.AnimationAction>;
    for (const name of Object.keys(breed.clips) as DeerClipName[]) {
      actions[name] = body.mixer.clipAction(breed.clips[name]);
    }
    const animal: Deer = {
      ...body,
      index: this.animals.length,
      herd,
      role,
      breed,
      scale,
      pace: rollRange(DEER.pace),
      actions,
      clock: createStateClock<DeerState>(DEER_STATE.graze),
      bend: new TurnBend(body.model, DEER.bend),
      beats: new ClipBeats(),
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
      routeStep: 0,
      drink: null,
      sips: 0,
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
      pivotState: DEER_STATE.graze,
      hasSensed: false,
      isWary: false,
      hasTurned: false,
      travel: 0,
      senseWait: 0,
      senseTime: 0,
      leapTime: 0,
      leapWait: rollRange(DEER.leap.every),
    };
    let head: THREE.Object3D = animal.holder;
    animal.model.traverse((child) => {
      if (head === animal.holder && DEER.bones.head.test(child.name))
        head = child;
    });
    this.heads.push(head);
    let leftLeg: THREE.Object3D = animal.holder;
    let rightLeg: THREE.Object3D = animal.holder;
    animal.model.traverse((child) => {
      if (DEER.bones.leftSide.test(child.name)) leftLeg = child;
      if (DEER.bones.rightSide.test(child.name)) rightLeg = child;
    });
    this.flanks.push([leftLeg, rightLeg]);
    const { pelvis, chest, head: headBone } = DEER.bones;
    const hitBones: THREE.Object3D[] = [];
    animal.model.traverse((child) => {
      if ([pelvis, chest, headBone].some((bone) => bone.test(child.name)))
        hitBones.push(child);
    });
    this.hitBones.push(hitBones);
    this.pelvises.push(
      animal.model.getObjectByName('RigPelvis') ?? animal.holder,
    );
    animal.y = this.heightField.getHeight(animal.x, animal.z);
    this.behaviour.startGrazing(animal);
    animal.timer = row[fields.graze] ?? 1;
    if (animal.current) {
      const { duration } = animal.current.getClip();
      animal.current.time = (row[fields.clipFraction] ?? 0) * duration;
      if (animal.current === actions.graze)
        animal.timer = duration - animal.current.time;
    }
    this.place(animal);
    return animal;
  }

  private static toRole(value: number): DeerRole {
    if (value === DEER_ROLE.stag) return DEER_ROLE.stag;
    if (value === DEER_ROLE.fawn) return DEER_ROLE.fawn;
    return DEER_ROLE.doe;
  }

  private findCollectable(feet: THREE.Vector3): Deer | null {
    let nearest: Deer | null = null;
    let nearestDistance = DEER.collectRadius ** 2;
    for (const animal of this.dead) {
      if (
        animal.clock.state !== DEER_STATE.dead ||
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
