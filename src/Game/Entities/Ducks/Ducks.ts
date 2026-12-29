import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { DUCK_STATE, DUCKS } from '../../../Config/ducks';
import { FIRE } from '../../../Config/fire';
import { SCARE } from '../../../Config/scare';
import { WATER } from '../../../Config/water';
import type { HuntHit } from '../../../Types/archery';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type {
  Duck,
  DuckClips,
  DuckEvents,
  DuckFlock,
  DuckHome,
  DuckPlace,
  DuckState,
  DucksConfig,
  DucksSetup,
} from '../../../Types/ducks';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { GlintSource } from '../../../Types/pickups';
import type { SwordBlow } from '../../../Types/sword';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import EventEmitter from '../../Core/EventEmitter';
import {
  createStateClock,
  enterState,
  tickState,
} from '../../Sim/Behaviour/stateMachine';
import { raySphere } from '../../Systems/Archery/raySphere';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { rollRange, seededRandom } from '../../Utils/random';
import AnimalRig from '../Animals/AnimalRig';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import ClipBeats from '../Animals/ClipBeats';
import CorpseDissolve from '../Animals/CorpseDissolve';
import PlayerFear from '../Animals/PlayerFear';
import DuckFall from './DuckFall';
import DuckFlight from './DuckFlight';
import DuckFoam from './DuckFoam';
import DuckSwim from './DuckSwim';
import DuckWaters from './DuckWaters';
import { createDuckActions, findDuckClips } from './duckClips';

export default class Ducks implements Burnable, GlintSource, WarmUpTarget {
  private static readonly SAVE_PREFIX = 'duck:';
  private static readonly MAX_DELTA = 0.1;
  private static readonly PLACE_TRIES = 8;
  private static readonly PLACE_ROOM = 2; // of open water left behind a landing spot
  private static readonly FOLLOW_TIME = 2.5; // until the last floating duck sets off after the group
  private static readonly START_SPOTS = 40;

  private readonly clips: DuckClips;
  private readonly rig: AnimalRig;
  private readonly material: THREE.MeshLambertMaterial;
  private readonly waters: DuckWaters;
  private readonly swim: DuckSwim;
  private readonly flight: DuckFlight;
  private readonly fall: DuckFall;
  private readonly foam: DuckFoam | null;
  private readonly flocks: DuckFlock[];
  private readonly ducks: Duck[];
  private readonly fear: PlayerFear;
  private readonly random: () => number;
  private readonly rayCentre: THREE.Vector3;
  private readonly boneScale: THREE.Vector3;
  private readonly threat: THREE.Vector3;
  private readonly dead: Set<Duck>; // dying, dead or gone, ticked while hidden too
  private readonly cooldownUntil: Map<number, number>; // duck → epoch ms it respawns
  private readonly dissolve: CorpseDissolve<Duck>;
  private readonly bloodPools: BloodPoolSpawner;
  private frame: number;
  private visited: number; // groups the debug panel has gone to

  public readonly burnLook = FIRE.animals.looks.duck;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = false;
  public readonly arrowSeatDepth = DUCKS.arrowSeatDepth;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<DuckEvents>;

  public constructor(setup: DucksSetup) {
    const { model, heightField, regions, scene, foam } = setup;
    this.clips = findDuckClips(model.animations);
    this.rig = new AnimalRig({
      scene: model.scene,
      clip: this.clips.float,
      headBones: /^head$/,
      isAfloat: true,
    });
    this.material = Ducks.createMaterial(model.scene);
    this.random = seededRandom(DUCKS.seed);
    this.events = new EventEmitter();
    this.waters = new DuckWaters(heightField, regions);
    const motion = {
      waters: this.waters,
      clips: this.clips,
      random: this.random,
      events: this.events,
    };
    this.swim = new DuckSwim(motion);
    this.flight = new DuckFlight(motion);
    this.fall = new DuckFall(this.waters, this.clips);
    this.foam = foam ? new DuckFoam(foam) : null;
    this.fear = new PlayerFear();
    this.rayCentre = new THREE.Vector3();
    this.boneScale = new THREE.Vector3();
    this.threat = new THREE.Vector3();
    this.dead = new Set();
    this.cooldownUntil = new Map();
    this.dissolve = new CorpseDissolve();
    this.bloodPools = setup.bloodPools;
    this.root = new THREE.Group();
    this.root.name = 'Ducks';
    this.flocks = [];
    this.ducks = [];
    this.frame = 0;
    this.visited = 0;
    for (const home of DUCKS.homes) this.createFlock(home);
    this.restoreCooldowns(setup.cooldowns);
    scene.add(this.root);
  }

  public get flockCount(): number {
    return this.flocks.length;
  }

  public get duckCount(): number {
    return this.ducks.length;
  }

  public get shownDucks(): number {
    return this.root.children.length;
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil)
      saved[`${Ducks.SAVE_PREFIX}${String(index)}`] = until;
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.ducks.map((duck) => duck.holder);
  }

  public get fearRadius(): number {
    return this.fear.radius(DUCKS.alertRadius);
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const flock = this.nearestFlock(from);
    return flock ? this.standOff(flock, from, distance, out) : false;
  }

  public standOffNext(distance: number, out: THREE.Vector3): boolean {
    const flock = this.flocks[this.visited % this.flocks.length];
    this.visited++;
    return flock ? this.standOff(flock, out, distance, out) : false;
  }

  public yawToNearest(from: THREE.Vector3): number {
    const flock = this.nearestFlock(from);
    return flock ? Math.atan2(flock.x - from.x, flock.z - from.z) : 0;
  }

  public scareNearest(from: THREE.Vector3): void {
    const flock = this.nearestFlock(from);
    if (flock?.isActive) this.scatter(flock, from);
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const duck of this.dead)
      if (this.isCollectable(duck)) visit(duck.x, duck.y, duck.z);
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.setCooldown(nearest, DUCKS.respawnTime);
    this.dissolve.startOn(nearest, nearest.holder, nearest.meshes);
    this.events.emit('caught', nearest.index);
    return true;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const duck of flock.members) {
        if (!Ducks.isAlive(duck)) continue;
        const distance = raySphere(
          origin,
          direction,
          length,
          Ducks.centreOf(duck, this.rayCentre),
          DUCKS.hitRadius,
        );
        if (distance < 0 || (found && distance >= hit.distance)) continue;
        found = true;
        hit.index = duck.index;
        hit.distance = distance;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number): void {
    const duck = this.ducks[index];
    if (duck && Ducks.isAlive(duck)) this.die(duck);
  }

  public scare(point: THREE.Vector3, radius: number): void {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      const isNear = flock.members.some(
        (duck) =>
          Ducks.isOnWater(duck) &&
          Math.hypot(duck.x - point.x, duck.z - point.z) < radius,
      );
      if (isNear) this.scatter(flock, point);
    }
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const duck of flock.members)
        if (Ducks.isAlive(duck)) visit(duck.index, duck);
    }
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const duck = this.ducks[index];
    if (!duck || duck.clock.state === DUCK_STATE.gone || !duck.flock.isActive)
      return false;
    if (this.fall.isDoused(duck)) return false;
    Ducks.centreOf(duck, out.centre);
    out.yaw = duck.yaw;
    out.scale = 1;
    out.isAlive = Ducks.isAlive(duck);
    return true;
  }

  public panic(index: number): void {
    const duck = this.ducks[index];
    if (duck) this.scare(this.threat.set(duck.x, duck.y, duck.z), SCARE.fire);
  }

  public scorch(index: number): void {
    const duck = this.ducks[index];
    if (duck && Ducks.isAlive(duck)) this.die(duck);
  }

  public slash(blow: SwordBlow, out: THREE.Vector3): boolean {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const duck of flock.members) {
        if (!Ducks.isAlive(duck)) continue;
        Ducks.centreOf(duck, out);
        if (!bladeTouches(blow, out, DUCKS.bladeRadius)) continue;
        this.die(duck);
        return true;
      }
    }
    return false;
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const duck = this.ducks[index];
    if (!duck?.flock.isActive || duck.clock.state === DUCK_STATE.gone)
      return -1;
    const bone = duck.bodyBone ?? duck.holder;
    bone.updateWorldMatrix(true, false);
    bone.matrixWorld.decompose(position, quaternion, this.boneScale);
    return 1;
  }

  public setWarmUp(stage: WarmUpStage): void {
    const [duck] = this.ducks;
    if (!duck) return;
    const isSeen = duck.flock.isActive && duck.clock.state !== DUCK_STATE.gone;
    showBody(this.root, duck.holder, stage !== 'off' || isSeen);
    if (stage === 'dissolve') this.dissolve.prime(duck.meshes);
    else this.dissolve.stop();
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, Ducks.MAX_DELTA);
    this.frame++;
    if (this.dissolve.update(step)) this.finishCollect();
    this.fear.update(step, feet);
    for (const flock of this.flocks) {
      const isActive = wantsActive(
        flock.isActive,
        Ducks.flockDistance(flock, feet),
        DUCKS.streaming,
      );
      if (isActive !== flock.isActive) this.setFlockActive(flock, isActive);
      if (isActive) this.updateFlock(flock, step, feet);
    }
    if (this.dead.size > 0) this.updateDead(step, feet);
    this.foam?.update(step, this.ducks, feet);
  }

  public destroy(): void {
    this.dissolve.destroy();
    this.foam?.destroy();
    this.events.destroy();
    for (const { mixer, model } of this.ducks) {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    }
    this.material.dispose();
    this.root.removeFromParent();
  }

  private nearestFlock(from: THREE.Vector3): DuckFlock | null {
    let best: DuckFlock | null = null;
    let bestGap = Infinity;
    for (const flock of this.flocks) {
      const gap = Math.hypot(flock.x - from.x, flock.z - from.z);
      if (gap >= bestGap) continue;
      best = flock;
      bestGap = gap;
    }
    return best;
  }

  private standOff(
    { x, z }: DuckFlock,
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const toward = Math.atan2(from.x - x, from.z - z);
    const ways = 16;
    for (let reach = distance; reach < distance * 5; reach += 2)
      for (let i = 0; i < ways; i++) {
        const angle = toward + (i / ways) * Math.PI * 2;
        out.set(x + Math.sin(angle) * reach, 0, z + Math.cos(angle) * reach);
        out.y = this.waters.ground(out.x, out.z);
        if (out.y > WATER.level + 0.3) return true;
      }
    return false;
  }

  private createFlock(home: DuckHome): void {
    const flock: DuckFlock = {
      index: this.flocks.length,
      home,
      members: [],
      baseX: home.x,
      baseZ: home.z,
      x: home.x,
      z: home.z,
      isActive: false,
      alert: 0,
      quiet: rollRange(DUCKS.callGap, this.random),
      alarm: 0,
      cry: 0,
      stay: rollRange(DUCKS.stay, this.random),
      drift: rollRange(DUCKS.drift, this.random),
      retry: 0,
      chase: 0,
    };
    for (let i = 0; i < home.size; i++) {
      const duck = this.createDuck(flock);
      flock.members.push(duck);
      this.ducks.push(duck);
      this.settle(duck);
    }
    this.flocks.push(flock);
  }

  private createDuck(flock: DuckFlock): Duck {
    const body = this.rig.createBody(() => this.material);
    body.holder.scale.setScalar(rollRange(DUCKS.size, this.random));
    const actions = createDuckActions(body.mixer, this.clips, this.random);
    actions.float.play();
    actions.float.time = this.random() * this.clips.float.duration;
    return {
      index: this.ducks.length,
      flock,
      ...body,
      actions,
      bodyBone: body.model.getObjectByName('body') ?? null,
      clock: createStateClock<DuckState>(DUCK_STATE.float),
      beats: new ClipBeats(),
      wariness: rollRange(DUCKS.wariness, this.random),
      phase: this.random() * Math.PI * 2,
      current: 'float',
      x: flock.x,
      y: WATER.level,
      z: flock.z,
      yaw: 0,
      pitch: 0,
      bank: 0,
      speed: 0,
      climb: 0,
      targetX: flock.x,
      targetZ: flock.z,
      timer: rollRange(DUCKS.floatTime, this.random),
      delay: 0,
      runYaw: 0,
      haste: 1,
      cruiseSpeed: DUCKS.flight.speed,
      cruiseHeight: DUCKS.flight.height,
      startHeight: 0,
      startSpeed: 0,
      ignore: 0,
      react: -1,
      next: null,
      impact: 0,
      restTime: -1,
      animationTime: 0,
    };
  }

  private settle(duck: Duck): void {
    const { flock } = duck;
    const { spread, space } = DUCKS.raft;
    duck.x = flock.x;
    duck.z = flock.z;
    for (let i = 0; i < Ducks.START_SPOTS; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = Math.sqrt(this.random()) * spread;
      const x = flock.x + Math.sin(angle) * reach;
      const z = flock.z + Math.cos(angle) * reach;
      const isTaken = flock.members.some(
        (other) =>
          other !== duck && Math.hypot(other.x - x, other.z - z) < space,
      );
      if (isTaken || !this.waters.isOpen(x, z)) continue;
      duck.x = x;
      duck.z = z;
      break;
    }
    duck.y = WATER.level;
    duck.yaw = this.random() * Math.PI * 2;
    duck.speed = 0;
    duck.climb = 0;
    duck.pitch = 0;
    duck.bank = 0;
    duck.react = -1;
    this.swim.float(duck);
    Ducks.place(duck);
  }

  private setFlockActive(flock: DuckFlock, isActive: boolean): void {
    flock.isActive = isActive;
    flock.alert = 0;
    flock.alarm = 0;
    flock.chase = 0;
    for (const duck of flock.members) {
      if (Ducks.isAlive(duck) && !isActive) this.settle(duck);
      Ducks.place(duck);
      showBody(
        this.root,
        duck.holder,
        isActive && duck.clock.state !== DUCK_STATE.gone,
      );
    }
  }

  private updateFlock(
    flock: DuckFlock,
    delta: number,
    feet: THREE.Vector3,
  ): void {
    flock.quiet -= delta;
    flock.retry -= delta;
    this.updateThreat(flock, delta, feet);
    this.updateAlarm(flock, delta);
    for (const duck of flock.members) {
      if (!Ducks.isAlive(duck)) continue;
      tickState(duck.clock, delta);
      duck.ignore -= delta;
      if (Ducks.isOnWater(duck)) this.swim.update(duck, delta, feet);
      else this.flight.update(duck, delta);
      if (this.flight.isDown(duck)) this.arrive(duck);
      Ducks.place(duck);
      duck.animationTime = tickMixer(
        duck.mixer,
        duck.animationTime + delta,
        (duck.x - feet.x) ** 2 + (duck.z - feet.z) ** 2,
        this.frame + duck.index,
        DUCKS.streaming,
      );
      this.beatWings(duck);
    }
  }

  private beatWings(duck: Duck): void {
    const { wingBeats }: DucksConfig = DUCKS;
    const beats = wingBeats[duck.current] ?? [];
    if (duck.beats.hasPassed(duck.actions[duck.current], beats))
      this.events.emit('beat', duck);
  }

  private arrive(duck: Duck): void {
    const flaps = this.random() < DUCKS.flapAfter.land;
    this.swim.float(duck, flaps ? 'flap' : null);
  }

  private updateThreat(
    flock: DuckFlock,
    delta: number,
    feet: THREE.Vector3,
  ): void {
    const afloat = flock.members.filter((duck) => Ducks.isOnWater(duck));
    if (afloat.length === 0) return;
    const nearest = Math.min(
      ...afloat.map(({ x, z }) => Math.hypot(x - feet.x, z - feet.z)),
    );
    if (nearest < this.fear.radius(DUCKS.flyRadius)) {
      this.scatter(flock, feet);
      return;
    }
    const alertRadius = this.fear.radius(DUCKS.alertRadius);
    if (nearest < alertRadius) {
      flock.alert = DUCKS.calmTime;
      this.notice(flock, afloat, delta, feet, alertRadius);
      return;
    }
    flock.alert -= delta;
    if (flock.alert > 0) return;
    flock.chase = 0;
    this.relax(afloat, delta);
    this.rejoin(flock, afloat);
    this.updateMood(flock, delta);
  }

  private notice(
    flock: DuckFlock,
    afloat: readonly Duck[],
    delta: number,
    feet: THREE.Vector3,
    alertRadius: number,
  ): void {
    const fleeRadius = this.fear.radius(DUCKS.fleeRadius);
    const calmChance = DUCKS.calmRate * delta;
    let isChased = false;
    for (const duck of afloat) {
      const { state } = duck.clock;
      const distance = Math.hypot(duck.x - feet.x, duck.z - feet.z);
      if (state === DUCK_STATE.flee) {
        isChased ||= distance < alertRadius * 0.7;
        const isFar = distance > alertRadius * DUCKS.farShare;
        if (isFar && this.random() < calmChance) this.swim.calm(duck);
        continue;
      }
      const isUsedToHer = state === DUCK_STATE.alert || duck.ignore > 0;
      const limit = (isUsedToHer ? fleeRadius : alertRadius) * duck.wariness;
      if (distance > limit) {
        duck.react = -1;
        continue;
      }
      if (duck.react < 0) duck.react = rollRange(DUCKS.reaction, this.random);
      duck.react -= delta;
      if (duck.react > 0) continue;
      duck.react = -1;
      if (distance < fleeRadius * duck.wariness) this.swim.flee(duck);
      else {
        this.swim.watch(duck);
        this.retreat(flock, feet);
      }
      Ducks.raiseAlarm(flock, DUCKS.alarm.notice);
    }
    if (isChased) {
      flock.chase += delta;
      Ducks.raiseAlarm(flock, DUCKS.alarm.notice);
    }
    if (flock.chase > DUCKS.flee.patience) this.scatter(flock, feet);
  }

  private relax(afloat: readonly Duck[], delta: number): void {
    for (const duck of afloat) {
      const { state } = duck.clock;
      duck.react = -1;
      if (state !== DUCK_STATE.alert && state !== DUCK_STATE.flee) continue;
      if (this.random() < DUCKS.calmRate * delta) this.swim.calm(duck);
    }
  }

  private rejoin(flock: DuckFlock, afloat: readonly Duck[]): void {
    for (const duck of afloat) {
      if (duck.clock.state !== DUCK_STATE.float) continue;
      if (Math.hypot(duck.x - flock.x, duck.z - flock.z) < DUCKS.rejoin)
        continue;
      this.flight.start(duck, this.placeIn(flock), 0, DUCKS.haste.calm);
    }
  }

  private placeIn(flock: DuckFlock): DuckPlace {
    const place = { x: flock.x, z: flock.z };
    for (let i = 0; i < Ducks.PLACE_TRIES; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = DUCKS.raft.spread * (0.3 + this.random() * 0.4);
      const x = flock.x + Math.sin(angle) * reach;
      const z = flock.z + Math.cos(angle) * reach;
      if (!this.waters.isOpen(x, z)) continue;
      place.x = x;
      place.z = z;
      if (this.waters.isOpenAhead(place, angle, Ducks.PLACE_ROOM)) break;
    }
    return place;
  }

  private retreat(flock: DuckFlock, feet: THREE.Vector3): void {
    const { retreat, alertRadius } = DUCKS;
    const away = Math.atan2(flock.x - feet.x, flock.z - feet.z);
    if (Math.hypot(flock.x - feet.x, flock.z - feet.z) > alertRadius.walk)
      return;
    for (const side of [0, 0.6, -0.6, 1.2, -1.2]) {
      const x = flock.x + Math.sin(away + side) * retreat;
      const z = flock.z + Math.cos(away + side) * retreat;
      if (this.tryMoveMiddle(flock, x, z)) return;
    }
  }

  private updateMood(flock: DuckFlock, delta: number): void {
    if (this.random() < (DUCKS.callChance * delta) / 2) {
      const duck =
        flock.members[Math.floor(this.random() * flock.members.length)];
      if (duck && Ducks.isOnWater(duck)) this.call(duck);
    }
    flock.drift -= delta;
    if (flock.drift <= 0) this.wander(flock);
    flock.stay -= delta;
    if (flock.stay > 0) return;
    flock.stay = rollRange(DUCKS.stay, this.random);
    this.flyAway(flock, null);
  }

  private wander(flock: DuckFlock): void {
    flock.drift = rollRange(DUCKS.drift, this.random);
    const { roam } = DUCKS.raft;
    const angle = this.random() * Math.PI * 2;
    const reach = Math.sqrt(this.random()) * roam;
    const wayX = flock.baseX + Math.sin(angle) * reach - flock.x;
    const wayZ = flock.baseZ + Math.cos(angle) * reach - flock.z;
    const share = Math.min(1, DUCKS.raft.stride / Math.hypot(wayX, wayZ));
    const x = flock.x + wayX * share;
    const z = flock.z + wayZ * share;
    if (!this.tryMoveMiddle(flock, x, z)) return;
    for (const duck of flock.members) {
      if (duck.clock.state !== DUCK_STATE.float) continue;
      duck.next = 'swim';
      duck.timer = Math.min(duck.timer, this.random() * Ducks.FOLLOW_TIME);
    }
  }

  private tryMoveMiddle(flock: DuckFlock, x: number, z: number): boolean {
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const share = i / steps;
      const wayX = flock.x + (x - flock.x) * share;
      const wayZ = flock.z + (z - flock.z) * share;
      if (!this.waters.isOpen(wayX, wayZ)) return false;
    }
    for (const side of [0, 0.5, 1, 1.5])
      if (
        !this.waters.isOpenAhead(
          { x, z },
          side * Math.PI,
          DUCKS.raft.spread * 0.7,
        )
      )
        return false;
    flock.x = x;
    flock.z = z;
    return true;
  }

  private scatter(flock: DuckFlock, threat: THREE.Vector3): void {
    flock.alert = DUCKS.calmTime;
    flock.chase = 0;
    Ducks.raiseAlarm(flock, DUCKS.alarm.scatter);
    if (flock.retry <= 0) {
      if (this.flyAway(flock, threat)) return;
      flock.retry = DUCKS.retry;
    }
    for (const duck of flock.members)
      if (Ducks.isOnWater(duck) && duck.clock.state !== DUCK_STATE.flee)
        this.swim.flee(duck);
  }

  private flyAway(flock: DuckFlock, threat: THREE.Vector3 | null): boolean {
    const flyers = flock.members.filter((duck) => Ducks.isAlive(duck));
    const [lead] = flyers;
    if (!lead) return false;
    const landing = this.waters.pickLanding(
      flock.home,
      lead,
      threat,
      this.random,
    );
    if (!landing) return false;
    flock.baseX = landing.x;
    flock.baseZ = landing.z;
    flock.x = landing.x;
    flock.z = landing.z;
    flock.stay = rollRange(DUCKS.stay, this.random);
    if (threat) {
      const gap = ({ x, z }: Duck): number =>
        (x - threat.x) ** 2 + (z - threat.z) ** 2;
      flyers.sort((a, b) => gap(a) - gap(b));
    }
    const { calm, scared } = DUCKS.haste;
    const turn = this.random() * Math.PI * 2;
    let delay = 0;
    for (const [i, duck] of flyers.entries()) {
      if (duck.clock.state === DUCK_STATE.land) continue;
      const angle = turn + (i / flyers.length) * Math.PI * 2;
      const reach = DUCKS.raft.spread * (0.45 + this.random() * 0.35);
      const target = {
        x: landing.x + Math.sin(angle) * reach,
        z: landing.z + Math.cos(angle) * reach,
      };
      this.flight.start(duck, target, delay, threat ? scared : calm);
      delay += rollRange(DUCKS.takeoffDelay, this.random) * (threat ? 1 : 2);
    }
    return true;
  }

  private call(duck: Duck): void {
    const { flock } = duck;
    if (flock.quiet > 0) return;
    flock.quiet = rollRange(DUCKS.callGap, this.random);
    this.events.emit('called', duck);
  }

  private updateAlarm(flock: DuckFlock, delta: number): void {
    if (flock.alarm <= 0) return;
    flock.alarm -= delta;
    flock.cry -= delta;
    if (flock.cry > 0) return;
    flock.cry = rollRange(DUCKS.alarm.gap, this.random);
    const alive = flock.members.filter((duck) => Ducks.isAlive(duck));
    const duck = alive[Math.floor(this.random() * alive.length)];
    if (duck) this.events.emit('alarmed', duck);
  }

  private die(duck: Duck): void {
    this.events.emit('shot', duck);
    this.fall.start(duck);
    this.dead.add(duck);
    this.setCooldown(
      duck,
      this.clips.death.duration + DUCKS.corpseTime + DUCKS.respawnTime,
    );
    this.scatter(duck.flock, this.threat.set(duck.x, duck.y, duck.z));
  }

  private updateDead(delta: number, feet: THREE.Vector3): void {
    for (const duck of this.dead) {
      const { state } = duck.clock;
      if (state === DUCK_STATE.gone) {
        this.updateGone(duck, delta, feet);
        continue;
      }
      tickState(duck.clock, delta);
      if (this.fall.update(duck, delta)) this.hitSurface(duck);
      if (duck.flock.isActive) {
        Ducks.place(duck);
        if (state === DUCK_STATE.dying)
          duck.mixer.update(duck.animationTime + delta);
        duck.animationTime = 0;
      }
      if (state === DUCK_STATE.dying) {
        if (!this.fall.hasSettled(duck)) continue;
        duck.timer = DUCKS.corpseTime;
        enterState(duck.clock, DUCK_STATE.dead);
        continue;
      }
      duck.timer -= delta;
      if (duck.timer <= 0 && duck !== this.dissolve.body) this.hide(duck);
    }
  }

  private updateGone(duck: Duck, delta: number, feet: THREE.Vector3): void {
    duck.timer -= delta;
    if (duck.timer > 0) return;
    const { x, z } = duck.flock;
    const away = DUCKS.respawnMinDistance;
    if ((x - feet.x) ** 2 + (z - feet.z) ** 2 < away * away) return;
    if (duck === this.dissolve.body) this.finishCollect();
    this.dead.delete(duck);
    this.cooldownUntil.delete(duck.index);
    this.settle(duck);
    showBody(this.root, duck.holder, duck.flock.isActive);
  }

  private hitSurface(duck: Duck): void {
    if (!duck.flock.isActive) return;
    if (!this.fall.isAshore(duck)) {
      this.foam?.fallIn(duck);
      this.events.emit('fellIn', duck);
      return;
    }
    const { size, growTime, linger, fade } = BLOOD.heron;
    this.bloodPools.spawn({
      x: duck.x,
      z: duck.z,
      size,
      growTime,
      linger,
      fade,
      holdWhile: () =>
        duck.clock.state === DUCK_STATE.dying ||
        duck.clock.state === DUCK_STATE.dead,
    });
  }

  private hide(duck: Duck): void {
    enterState(duck.clock, DUCK_STATE.gone);
    duck.timer = DUCKS.respawnTime;
    showBody(this.root, duck.holder, false);
  }

  private isCollectable(duck: Duck): boolean {
    return duck.clock.state === DUCK_STATE.dead && duck !== this.dissolve.body;
  }

  private findCollectable(feet: THREE.Vector3): Duck | null {
    let nearest: Duck | null = null;
    let nearestDistance = DUCKS.collectRadius ** 2;
    for (const duck of this.dead) {
      if (!this.isCollectable(duck)) continue;
      const distance = (duck.x - feet.x) ** 2 + (duck.z - feet.z) ** 2;
      if (distance > nearestDistance) continue;
      nearest = duck;
      nearestDistance = distance;
    }
    return nearest;
  }

  private finishCollect(): void {
    const duck = this.dissolve.body;
    if (!duck) return;
    this.dissolve.stop();
    if (duck.clock.state === DUCK_STATE.dead) this.hide(duck);
  }

  private setCooldown(duck: Duck, time: number): void {
    this.cooldownUntil.set(duck.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Ducks.SAVE_PREFIX) || until <= now) continue;
      const duck = this.ducks[Number(key.slice(Ducks.SAVE_PREFIX.length))];
      if (!duck) continue;
      this.cooldownUntil.set(duck.index, until);
      enterState(duck.clock, DUCK_STATE.gone);
      duck.timer = (until - now) / 1000;
      this.dead.add(duck);
    }
  }

  private static raiseAlarm(flock: DuckFlock, time: number): void {
    if (flock.alarm <= 0) flock.cry = 0;
    flock.alarm = Math.max(flock.alarm, time);
  }

  private static flockDistance(flock: DuckFlock, feet: THREE.Vector3): number {
    let nearest = (flock.x - feet.x) ** 2 + (flock.z - feet.z) ** 2;
    if (!flock.isActive) return nearest;
    for (const { clock, x, z } of flock.members)
      if (clock.state !== DUCK_STATE.gone)
        nearest = Math.min(nearest, (x - feet.x) ** 2 + (z - feet.z) ** 2);
    return nearest;
  }

  private static centreOf(duck: Duck, out: THREE.Vector3): THREE.Vector3 {
    return out.set(duck.x, duck.y + DUCKS.centreLift, duck.z);
  }

  private static isAlive(duck: Duck): boolean {
    return duck.clock.state < DUCK_STATE.dying;
  }

  private static isOnWater(duck: Duck): boolean {
    return duck.clock.state < DUCK_STATE.takeoff;
  }

  private static place(duck: Duck): void {
    duck.holder.position.set(duck.x, duck.y, duck.z);
    duck.holder.rotation.set(duck.pitch, duck.yaw, duck.bank);
  }

  private static createMaterial(
    source: THREE.Object3D,
  ): THREE.MeshLambertMaterial {
    const skins: THREE.MeshStandardMaterial[] = [];
    source.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const { material } = child as THREE.Mesh;
      if (material instanceof THREE.MeshStandardMaterial) skins.push(material);
    });
    const skin = skins.at(-1);
    if (!skin) throw new Error('Duck material missing');
    const { map, color } = skin;
    return new THREE.MeshLambertMaterial({ map, color });
  }
}
