import * as THREE from 'three';
import { BAT_STATE, BATS, PACK_PHASE, SWARM_STATE } from '../../../Config/bats';
import { FIRE } from '../../../Config/fire';
import { SMALL_HEALTH_BAR } from '../../../Config/healthBar';
import { WATER } from '../../../Config/water';
import type { ArrowKind, HuntHit } from '../../../Types/archery';
import type {
  Bat,
  BatEffects,
  BatState,
  BatsEvents,
  BatsSetup,
  Swarm,
  SwarmState,
} from '../../../Types/bats';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { SwordBlow } from '../../../Types/sword';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import type { FoeSpot } from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { nearestFlier } from '../../Systems/Sword/nearestFlier';
import type HeightField from '../../World/Terrain/HeightField';
import { showBody } from '../Animals/animalStreaming';
import CorpseDissolve from '../Animals/CorpseDissolve';
import HealthBars from '../Animals/HealthBars';
import BatModel from './BatModel';

export default class Bats implements Burnable, WarmUpTarget {
  private static readonly ROOST_FIELDS = { x: 0, z: 1 };
  private static readonly BAT_FIELDS = {
    roost: 0,
    variant: 1,
    size: 2,
    flapMultiplier: 3,
    angle: 4,
    direction: 5,
    radiusShare: 6,
    heightShare: 7,
    bob: 8,
    glideIn: 9,
    slotX: 10,
    slotY: 11,
    slotZ: 12,
    clipTime: 13,
  };
  private static readonly SAVE_PREFIX = 'bats:';
  private static readonly NIGHT_EPSILON = 1e-3;
  private static readonly DUSK_BEFORE = 0.5; // h before sunset the night factor starts
  private static readonly DUSK_AFTER = 1; // h after sunset it is full night
  private static readonly DAWN_BEFORE = 1; // h before sunrise night starts to lift
  private static readonly DAWN_AFTER = 0.5; // h after sunrise it is day
  private static readonly ROOST_BOB_RATE = 1.4;
  private static readonly ROOST_BOB_HEIGHT = 0.8;
  private static readonly PACK_BOB_RATE = 3.1;
  private static readonly PACK_BOB_HEIGHT = 0.15;
  private static readonly PACK_SPEED_BOOST = 1.4;
  private static readonly PACK_TURN_BOOST = 1.5; // of the turn rate
  private static readonly PACK_FLATTEN = 0.5;
  private static readonly ORIENT_RATE = 6;
  private static readonly MAX_PITCH = 0.9;
  private static readonly MAX_ROLL = 0.8;
  private static readonly BANK = 0.25; // roll per rad/s of turning
  private static readonly MIN_FLAT_SPEED = 0.1;
  private static readonly FACE_SPEED = 0.05;
  private static readonly GLIDE_MIN_SPEED = 1.5;
  private static readonly GLIDE_MAX_SINK = 2;
  private static readonly GLIDE_EASE = 8;
  private static readonly SICK_DRAG = 2.5;
  private static readonly SICK_SINK = 3;
  private static readonly SICK_WOBBLE = 9; // times the bob
  private static readonly SICK_ROLL = 6;
  private static readonly SICK_FLAP = 0.45;
  private static readonly DEATH_SLOWDOWN = 0.3;
  private static readonly DEATH_LIFT = 1.5;
  private static readonly DEATH_SPIN = { min: 4, range: 4 };
  private static readonly DEATH_FLAP = 0.3;
  private static readonly SLIDE_PROBE = 0.6;
  private static readonly SLIDE_BASE_SPEED = 1.5;
  private static readonly SLIDE_SLOPE_SPEED = 4;
  private static readonly SPREAD_HOLD = 99;
  private static readonly FIRE_JITTER = 0.05;
  private static readonly SPARKLE_COUNT = 3;
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly heightField: HeightField;
  private readonly model: BatModel;
  private readonly swarms: Swarm[];
  private readonly bats: Bat[];
  private readonly cooldownUntil: Map<number, number>; // swarm → epoch ms it respawns
  private readonly dissolve: CorpseDissolve<Bat>;
  private readonly hour: () => number;
  private readonly sunrise: number; // h
  private readonly sunset: number; // h
  private readonly snowLift: () => number;
  private readonly canBite: () => boolean;
  private readonly bite: (damage: number, x: number, z: number) => boolean;
  private readonly maxHearts: number;
  private readonly goal: THREE.Vector3;
  private readonly cloudCentre: THREE.Vector3;
  private readonly glintPoint: THREE.Vector3;
  private readonly healthBars: HealthBars;
  private night: number;

  public readonly burnLook = FIRE.animals.looks.bat;
  public readonly hitEffect = 'burst';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = 0.02;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<BatsEvents>;
  public effects: BatEffects | null;
  public locked: FoeSpot | null; // where the bat is that the next cut should hit

  public constructor(setup: BatsSetup) {
    this.heightField = setup.heightField;
    this.model = new BatModel(setup.model, setup.eyeTexture);
    this.hour = setup.hour;
    this.sunrise = setup.sunrise;
    this.sunset = setup.sunset;
    this.snowLift = setup.snowLift;
    this.canBite = setup.canBite;
    this.bite = setup.bite;
    this.maxHearts = setup.maxHearts;
    this.swarms = [];
    this.bats = [];
    this.cooldownUntil = new Map();
    this.dissolve = new CorpseDissolve();
    this.goal = new THREE.Vector3();
    this.cloudCentre = new THREE.Vector3();
    this.glintPoint = new THREE.Vector3();
    this.night = -1;
    this.effects = null;
    this.locked = null;
    this.healthBars = new HealthBars(setup.scene, SMALL_HEALTH_BAR);
    this.root = new THREE.Group();
    this.root.name = 'Bats';
    this.events = new EventEmitter();
    this.createSwarms(setup);
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.root);
  }

  public get roostCount(): number {
    return this.swarms.length;
  }

  public get batCount(): number {
    return this.bats.length;
  }

  public get activeSwarms(): number {
    return this.swarms.filter((swarm) => swarm.isActive).length;
  }

  public get attackingSwarms(): number {
    return this.swarms.filter(
      (swarm) => swarm.clock.state === SWARM_STATE.attack,
    ).length;
  }

  public get aliveBats(): number {
    return this.bats.filter((bat) => bat.clock.state === BAT_STATE.fly).length;
  }

  public get isAttacking(): boolean {
    return this.attackingSwarms > 0;
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Bats.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.bats.map((bat) => bat.holder);
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    let best: Swarm | null = null;
    let bestDistance = Infinity;
    for (const swarm of this.swarms) {
      const squared = (swarm.x - from.x) ** 2 + (swarm.z - from.z) ** 2;
      if (squared >= bestDistance) continue;
      best = swarm;
      bestDistance = squared;
    }
    if (!best) return false;
    const x = best.x + distance;
    out.set(x, this.heightField.getHeight(x, best.z), best.z);
    return true;
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.dissolve.startOn(nearest, nearest.holder, nearest.meshes);
    this.events.emit('wingPicked');
    return true;
  }

  public respawnAll(): void {
    this.finishCollect();
    for (const swarm of this.swarms) this.respawn(swarm);
  }

  public setWarmUp(stage: WarmUpStage): void {
    const bat = this.bats.find(
      (candidate) => candidate.clock.state !== BAT_STATE.gone,
    );
    if (!bat) return;
    showBody(this.root, bat.holder, stage !== 'off' || bat.swarm.isActive);
    if (stage === 'dissolve') this.dissolve.prime(bat.meshes);
    else this.dissolve.stop();
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const swarm of this.swarms) {
      if (!swarm.isActive || swarm.clock.state === SWARM_STATE.wiped) continue;
      for (const bat of swarm.members) {
        if (bat.clock.state !== BAT_STATE.fly) continue;
        const distance = Bats.clampedRay(
          origin,
          direction,
          length,
          bat.position,
        );
        if (distance < 0 || (found && distance >= hit.distance)) continue;
        found = true;
        hit.index = bat.index;
        hit.distance = distance;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number, kind: ArrowKind): void {
    const bat = this.bats[index];
    if (bat?.clock.state !== BAT_STATE.fly) return;
    const { swarm } = bat;
    const rest = swarm.members.filter(
      (other) =>
        other !== bat && other.clock.state === BAT_STATE.fly && other.dieIn < 0,
    );
    const others = Math.ceil(swarm.members.length * BATS.groupShare) - 1;
    switch (kind) {
      case 'lightning':
        this.chainLightning(bat, rest, others);
        break;
      case 'fire':
        for (const other of rest) {
          other.dieIn =
            other.position.distanceTo(bat.position) / BATS.chainSpeed +
            Math.random() * Bats.FIRE_JITTER;
          other.dieKind = kind;
        }
        break;
      case 'poison':
        this.poisonCloud(bat, Bats.nearest(bat, rest, others));
        break;
      case 'basic':
        break;
    }
    this.die(bat, kind, 0);
    if (swarm.clock.state === SWARM_STATE.wiped) return;
    swarm.refill = BATS.respawnTime;
    if (kind === 'fire' && swarm.clock.state === SWARM_STATE.attack) {
      swarm.phase = PACK_PHASE.hold;
      swarm.phaseTime = Bats.SPREAD_HOLD;
    }
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const bat of this.bats)
      if (bat.swarm.isActive && bat.clock.state === BAT_STATE.fly)
        visit(bat.index, bat.position);
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const bat = this.bats[index];
    if (!bat?.swarm.isActive || bat.clock.state === BAT_STATE.gone)
      return false;
    out.centre.copy(bat.position);
    out.yaw = 0;
    out.scale = 1;
    out.isAlive = bat.clock.state === BAT_STATE.fly;
    return true;
  }

  public panic(index: number): void {
    this.scorch(index);
  }

  public scorch(index: number): void {
    const bat = this.bats[index];
    if (!bat) return;
    this.die(bat, 'fire', 0);
    if (!Bats.isWiped(bat.swarm)) bat.swarm.refill = BATS.respawnTime;
  }

  public slash(blow: SwordBlow): boolean {
    let isCut = false;
    for (const swarm of this.swarms) {
      if (!swarm.isActive || Bats.isWiped(swarm)) continue;
      for (const bat of swarm.members) {
        if (bat.clock.state !== BAT_STATE.fly || bat.lastBlow === blow.id)
          continue;
        if (!bladeTouches(blow, bat.position, BATS.bladeRadius)) continue;
        this.cut(bat, blow);
        isCut = true;
      }
    }
    return isCut;
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const bat = this.bats[index];
    if (!bat) return -1;
    const { state } = bat.clock;
    if (state !== BAT_STATE.fall && state !== BAT_STATE.dead) return -1;
    quaternion.copy(bat.holder.quaternion);
    position.copy(bat.holder.position);
    return 1;
  }

  public foeFor(
    from: THREE.Vector3,
    within: number,
    keep: number,
    last: FoeSpot | null,
  ): THREE.Vector3 | null {
    const diving = this.bats.filter(
      (bat) =>
        bat.swarm.clock.state === SWARM_STATE.attack && Bats.canStrike(bat),
    );
    return nearestFlier(diving, from, within, keep, last)?.position ?? null;
  }

  public guardTarget(from: THREE.Vector3, radius: number): Swarm | null {
    let best: Swarm | null = null;
    let bestDistance = radius * radius;
    for (const swarm of this.swarms) {
      if (swarm.clock.state !== SWARM_STATE.attack) continue;
      const distance = swarm.centre.distanceToSquared(from);
      if (distance >= bestDistance) continue;
      best = swarm;
      bestDistance = distance;
    }
    return best;
  }

  public liveCount(swarm: Swarm): number {
    let count = 0;
    for (const bat of swarm.members) if (Bats.canStrike(bat)) count++;
    return count;
  }

  public isCharging(swarm: Swarm): boolean {
    return (
      swarm.clock.state === SWARM_STATE.attack &&
      swarm.phase === PACK_PHASE.charge &&
      !swarm.hasBitten
    );
  }

  public preyFor(swarm: Swarm, from: THREE.Vector3): Bat | null {
    let best: Bat | null = null;
    let bestDistance = Infinity;
    for (const bat of swarm.members) {
      if (!Bats.canStrike(bat)) continue;
      const distance = bat.position.distanceToSquared(from);
      if (distance >= bestDistance) continue;
      best = bat;
      bestDistance = distance;
    }
    return best;
  }

  public isStrikable(bat: Bat): boolean {
    return Bats.canStrike(bat);
  }

  public strike(swarm: Swarm, bat: Bat): boolean {
    if (swarm.clock.state !== SWARM_STATE.attack) return false;
    if (
      swarm.phase === PACK_PHASE.windup ||
      swarm.phase === PACK_PHASE.charge
    ) {
      swarm.phase = PACK_PHASE.gather;
      swarm.nextHold = Bats.pick(BATS.diveEvery);
    }
    swarm.hasBitten = false;
    if (this.liveCount(swarm) <= 1 || !Bats.canStrike(bat)) return false;
    this.die(bat, 'basic', 1);
    if (!Bats.isWiped(swarm)) swarm.refill = BATS.respawnTime;
    return true;
  }

  public hideHealthBars(): void {
    this.healthBars.hide();
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, BATS.maxDelta);
    if (this.dissolve.update(step)) this.finishCollect();
    this.setNight();
    const aggro =
      BATS.aggroRadius.day +
      (BATS.aggroRadius.night - BATS.aggroRadius.day) * this.night;
    const isDown = !this.canBite();
    const { activeRadius, activeMargin } = BATS.streaming;
    const on = activeRadius * activeRadius;
    const off = (activeRadius + activeMargin) ** 2;
    const away = BATS.respawnMinDistance * BATS.respawnMinDistance;

    for (const swarm of this.swarms) {
      const distance = (swarm.x - feet.x) ** 2 + (swarm.z - feet.z) ** 2;
      const wanted =
        swarm.clock.state === SWARM_STATE.attack ||
        (swarm.isActive ? distance < off : distance < on);
      if (wanted !== swarm.isActive) this.setSwarmActive(swarm, wanted);

      if (swarm.clock.state === SWARM_STATE.wiped) {
        swarm.timer -= step;
        this.updateDead(swarm, step, feet);
        if (swarm.timer <= 0 && distance > away) this.respawn(swarm);
        continue;
      }
      if (swarm.refill > 0) {
        swarm.refill -= step;
        if (swarm.refill <= 0) {
          if (swarm.clock.state === SWARM_STATE.roost && distance > away) {
            this.refill(swarm);
          } else {
            swarm.refill = BATS.refillRetry;
          }
        }
      }
      if (!swarm.isActive) continue;

      this.updateAggro(swarm, step, feet, distance, aggro, isDown);
      for (const bat of swarm.members) {
        if (bat.clock.state === BAT_STATE.fly) {
          this.steer(bat, swarm, step);
          if (bat.dieIn >= 0) {
            if (bat.dieKind === 'poison') this.sicken(bat, step);
            bat.dieIn -= step;
            if (bat.dieIn < 0) this.chainDie(bat);
          }
        }
        this.place(bat);
        const { state } = bat.clock;
        if (state === BAT_STATE.fly || state === BAT_STATE.fall) {
          bat.mixer.update(step);
        }
      }
      this.updateDead(swarm, step, feet);
    }
    this.updateHealthBars(step);
  }

  public destroy(): void {
    this.dissolve.destroy();
    this.healthBars.destroy();
    for (const bat of this.bats) {
      bat.mixer.stopAllAction();
      bat.mixer.uncacheRoot(bat.model);
    }
    this.root.removeFromParent();
    this.model.destroy();
    this.events.destroy();
  }

  private setNight(): void {
    const hour = this.hour();
    const night = Math.min(
      1,
      THREE.MathUtils.smoothstep(
        hour,
        this.sunset - Bats.DUSK_BEFORE,
        this.sunset + Bats.DUSK_AFTER,
      ) +
        (1 -
          THREE.MathUtils.smoothstep(
            hour,
            this.sunrise - Bats.DAWN_BEFORE,
            this.sunrise + Bats.DAWN_AFTER,
          )),
    );
    if (Math.abs(night - this.night) <= Bats.NIGHT_EPSILON) return;
    this.night = night;
    this.model.setNight(night);
  }

  private updateAggro(
    swarm: Swarm,
    delta: number,
    feet: THREE.Vector3,
    distance: number,
    aggro: number,
    isDown: boolean,
  ): void {
    const state: SwarmState = swarm.clock.state;
    switch (state) {
      case SWARM_STATE.roost:
        if (
          !isDown &&
          distance < aggro * aggro &&
          Math.abs(feet.y - swarm.groundY) < BATS.aggroHeight
        ) {
          this.engage(swarm);
        }
        break;
      case SWARM_STATE.attack: {
        const leash = BATS.leashRadius * BATS.leashRadius;
        const lose = BATS.loseRadius * BATS.loseRadius;
        if (
          isDown ||
          distance > leash ||
          swarm.centre.distanceToSquared(feet) > lose
        ) {
          enterState(swarm.clock, SWARM_STATE.roost);
        } else {
          this.updatePack(swarm, delta, feet);
        }
        break;
      }
      case SWARM_STATE.wiped:
        break;
    }
  }

  private engage(swarm: Swarm): void {
    enterState(swarm.clock, SWARM_STATE.attack);
    this.events.emit('engaged');
    swarm.centre.set(0, 0, 0);
    let count = 0;
    for (const bat of swarm.members) {
      if (bat.clock.state !== BAT_STATE.fly) continue;
      swarm.centre.add(bat.position);
      count++;
    }
    if (count > 0) swarm.centre.divideScalar(count);
    swarm.centreVelocity.set(0, 0, 0);
    swarm.phase = PACK_PHASE.gather;
    swarm.phaseTime = 0;
    swarm.nextHold = BATS.firstDive;
  }

  private updatePack(swarm: Swarm, delta: number, feet: THREE.Vector3): void {
    const pack = BATS.pack;
    const { centre } = swarm;
    const previousX = centre.x;
    const previousY = centre.y;
    const previousZ = centre.z;
    let awayX = centre.x - feet.x;
    let awayZ = centre.z - feet.z;
    const awayLength = Math.hypot(awayX, awayZ);
    if (awayLength < 1e-3) {
      awayX = 1;
      awayZ = 0;
    } else {
      awayX /= awayLength;
      awayZ /= awayLength;
    }
    swarm.phaseTime -= delta;
    switch (swarm.phase) {
      case PACK_PHASE.gather:
      case PACK_PHASE.hold: {
        const isHolding = swarm.phase === PACK_PHASE.hold;
        const toward = this.goal.set(
          feet.x + awayX * pack.holdDistance - centre.x,
          feet.y + pack.holdHeight - centre.y,
          feet.z + awayZ * pack.holdDistance - centre.z,
        );
        const reach = toward.length();
        const speed = Math.min(
          BATS.chaseSpeed,
          reach * (isHolding ? pack.holdPull : pack.gatherPull),
        );
        if (reach > 1e-3)
          centre.addScaledVector(toward, (speed * delta) / reach);
        if (isHolding) {
          swarm.sway += delta * pack.sway;
          const sideways = Math.cos(swarm.sway) * pack.swaySpeed * delta;
          centre.x += -awayZ * sideways;
          centre.z += awayX * sideways;
          if (swarm.phaseTime <= 0) {
            swarm.phase = PACK_PHASE.windup;
            swarm.phaseTime = BATS.diveWindup;
          }
        } else if (reach < pack.gatherReach) {
          swarm.phase = PACK_PHASE.hold;
          swarm.phaseTime = swarm.nextHold;
        }
        break;
      }
      case PACK_PHASE.windup:
        centre.y += pack.windupRise * delta;
        centre.x += awayX * pack.windupBack * delta;
        centre.z += awayZ * pack.windupBack * delta;
        if (swarm.phaseTime <= 0) {
          swarm.phase = PACK_PHASE.charge;
          swarm.phaseTime = BATS.chargeTime;
          swarm.hasBitten = false;
          swarm.chargeDirection
            .set(
              feet.x - centre.x,
              feet.y + BATS.biteHeight - centre.y,
              feet.z - centre.z,
            )
            .normalize();
        }
        break;
      case PACK_PHASE.charge: {
        centre.addScaledVector(swarm.chargeDirection, BATS.diveSpeed * delta);
        if (!swarm.hasBitten) this.tryBite(swarm, feet);
        const direction = swarm.chargeDirection;
        const past =
          (centre.x - feet.x) * direction.x +
          (centre.y - feet.y - BATS.biteHeight) * direction.y +
          (centre.z - feet.z) * direction.z;
        if (past > pack.overshoot || swarm.phaseTime <= 0) {
          swarm.phase = PACK_PHASE.gather;
          swarm.nextHold = swarm.hasBitten
            ? BATS.biteCooldown
            : Bats.pick(BATS.diveEvery);
        }
        break;
      }
    }
    const floor =
      this.heightField.getHeight(centre.x, centre.z) + pack.groundClearance;
    if (centre.y < floor) centre.y = floor;
    if (delta > 0) {
      swarm.centreVelocity.set(
        (centre.x - previousX) / delta,
        (centre.y - previousY) / delta,
        (centre.z - previousZ) / delta,
      );
    }
  }

  private tryBite(swarm: Swarm, feet: THREE.Vector3): void {
    const reach = BATS.biteRadius * BATS.biteRadius;
    for (const bat of swarm.members) {
      if (bat.clock.state !== BAT_STATE.fly) continue;
      const x = bat.position.x - feet.x;
      const z = bat.position.z - feet.z;
      const y = bat.position.y - feet.y;
      if (x * x + z * z >= reach) continue;
      if (y <= BATS.biteBand.below || y >= BATS.biteBand.above) continue;
      swarm.hasBitten = this.bite(
        this.maxHearts / BATS.bitesToKill,
        bat.position.x,
        bat.position.z,
      );
      if (swarm.hasBitten) return;
    }
  }

  private steer(bat: Bat, swarm: Swarm, delta: number): void {
    const goal = this.goal;
    let maxSpeed: number = BATS.roostSpeed;
    let response: number = BATS.turnRate;
    let rate: number = BATS.flapRate.roost;
    if (swarm.clock.state === SWARM_STATE.attack) {
      const pack = BATS.pack;
      const isCharging = swarm.phase === PACK_PHASE.charge;
      maxSpeed =
        (isCharging ? BATS.diveSpeed : BATS.chaseSpeed) * Bats.PACK_SPEED_BOOST;
      response = BATS.turnRate * Bats.PACK_TURN_BOOST;
      rate =
        swarm.phase === PACK_PHASE.hold || swarm.phase === PACK_PHASE.gather
          ? BATS.flapRate.chase
          : BATS.flapRate.dive;
      bat.bob += delta * Bats.PACK_BOB_RATE;
      const tight = isCharging ? pack.chargeTighten : 1;
      goal
        .set(
          swarm.centre.x + bat.slot.x * pack.radius * tight - bat.position.x,
          swarm.centre.y +
            bat.slot.y * pack.radius * Bats.PACK_FLATTEN * tight +
            Math.sin(bat.bob) * Bats.PACK_BOB_HEIGHT -
            bat.position.y,
          swarm.centre.z + bat.slot.z * pack.radius * tight - bat.position.z,
        )
        .multiplyScalar(pack.slotPull)
        .add(swarm.centreVelocity);
    } else {
      const radius = Bats.loopRadius(bat);
      bat.angle += (bat.direction * BATS.roostSpeed * delta) / radius;
      bat.bob += delta * Bats.ROOST_BOB_RATE;
      const x = swarm.x + Math.cos(bat.angle) * radius;
      const z = swarm.z + Math.sin(bat.angle) * radius;
      const y =
        swarm.groundY +
        Bats.loopHeight(bat) +
        Math.sin(bat.bob) * Bats.ROOST_BOB_HEIGHT;
      const home = BATS.roostFlyHome * BATS.roostFlyHome;
      if ((x - bat.position.x) ** 2 + (z - bat.position.z) ** 2 > home) {
        maxSpeed = BATS.chaseSpeed;
      }
      goal
        .set(x - bat.position.x, y - bat.position.y, z - bat.position.z)
        .multiplyScalar(BATS.roostPull);
      goal.x += -Math.sin(bat.angle) * bat.direction * BATS.roostSpeed;
      goal.z += Math.cos(bat.angle) * bat.direction * BATS.roostSpeed;
    }
    this.separate(bat, swarm, goal);
    this.fly(bat, goal, maxSpeed, response, delta, rate);
  }

  private separate(bat: Bat, swarm: Swarm, goal: THREE.Vector3): void {
    const spacing = BATS.separation;
    for (const other of swarm.members) {
      if (other === bat || other.clock.state !== BAT_STATE.fly) continue;
      const x = bat.position.x - other.position.x;
      const y = bat.position.y - other.position.y;
      const z = bat.position.z - other.position.z;
      const squared = x * x + y * y + z * z;
      if (squared >= spacing * spacing || squared <= 1e-6) continue;
      const push =
        ((spacing - Math.sqrt(squared)) / spacing) * BATS.separationPush;
      goal.x += x * push;
      goal.y += y * push;
      goal.z += z * push;
    }
  }

  private fly(
    bat: Bat,
    goal: THREE.Vector3,
    maxSpeed: number,
    response: number,
    delta: number,
    rate: number,
  ): void {
    const length = goal.length();
    if (length > maxSpeed) goal.multiplyScalar(maxSpeed / length);
    const previousYaw = Math.atan2(bat.velocity.x, bat.velocity.z);
    bat.velocity.lerp(goal, Math.min(1, response * delta));
    bat.position.addScaledVector(bat.velocity, delta);
    const ground =
      this.heightField.getHeight(bat.position.x, bat.position.z) +
      BATS.groundClearance;
    if (bat.position.y < ground) {
      bat.position.y = ground;
      if (bat.velocity.y < 0) bat.velocity.y = 0;
    }

    const flat = Math.hypot(bat.velocity.x, bat.velocity.z);
    if (flat > Bats.FACE_SPEED)
      bat.yaw = Math.atan2(bat.velocity.x, bat.velocity.z);
    let turn = bat.yaw - previousYaw;
    if (turn > Math.PI) turn -= Math.PI * 2;
    else if (turn < -Math.PI) turn += Math.PI * 2;
    const turnRate = delta > 0 ? turn / delta : 0;
    const ease = Math.min(1, delta * Bats.ORIENT_RATE);
    bat.pitch +=
      (THREE.MathUtils.clamp(
        -Math.atan2(bat.velocity.y, Math.max(flat, Bats.MIN_FLAT_SPEED)),
        -Bats.MAX_PITCH,
        Bats.MAX_PITCH,
      ) -
        bat.pitch) *
      ease;
    bat.roll +=
      (THREE.MathUtils.clamp(
        -turnRate * Bats.BANK,
        -Bats.MAX_ROLL,
        Bats.MAX_ROLL,
      ) -
        bat.roll) *
      ease;
    this.glide(bat, delta, rate, flat);
  }

  private glide(bat: Bat, delta: number, rate: number, flat: number): void {
    const canGlide =
      rate <= BATS.flapRate.chase &&
      flat > Bats.GLIDE_MIN_SPEED &&
      bat.velocity.y > -Bats.GLIDE_MAX_SINK;
    if (bat.glide > 0) {
      bat.glide -= delta;
      if (!canGlide) bat.glide = 0;
      const toSpread = this.model.spreadTime - bat.action.time;
      bat.action.time += toSpread * Math.min(1, delta * Bats.GLIDE_EASE);
      bat.action.timeScale = 0;
      return;
    }
    bat.glideIn -= delta;
    if (bat.glideIn <= 0 && canGlide) {
      bat.glide = Bats.pick(BATS.variety.glideTime);
      bat.glideIn = Bats.pick(BATS.variety.glideEvery);
    }
    bat.action.timeScale = rate * bat.flapMultiplier;
  }

  private place(bat: Bat): void {
    bat.holder.position.copy(bat.position);
    bat.holder.rotation.set(bat.pitch, bat.yaw, bat.roll);
  }

  private setSwarmActive(swarm: Swarm, active: boolean): void {
    swarm.isActive = active;
    for (const bat of swarm.members) {
      showBody(
        this.root,
        bat.holder,
        active && bat.clock.state !== BAT_STATE.gone,
      );
    }
  }

  private sicken(bat: Bat, delta: number): void {
    bat.velocity.multiplyScalar(1 - Math.min(1, delta * Bats.SICK_DRAG));
    bat.velocity.y -= Bats.SICK_SINK * delta;
    bat.roll += Math.sin(bat.bob * Bats.SICK_WOBBLE) * delta * Bats.SICK_ROLL;
    bat.action.timeScale = Bats.SICK_FLAP;
    bat.trailIn -= delta;
    if (bat.trailIn > 0) return;
    bat.trailIn = BATS.trailEvery.sick;
    this.effects?.emitFumes(bat.position, 1);
  }

  private chainLightning(struck: Bat, rest: Bat[], hops: number): void {
    let from = struck;
    let delay = 0;
    for (let hop = 0; hop < hops && rest.length > 0; hop++) {
      let nearest = 0;
      let nearestDistance = Infinity;
      for (const [i, other] of rest.entries()) {
        const distance = other.position.distanceToSquared(from.position);
        if (distance >= nearestDistance) continue;
        nearest = i;
        nearestDistance = distance;
      }
      const [next] = rest.splice(nearest, 1);
      if (!next) break;
      delay += BATS.lightning.hopTime;
      next.dieIn = delay;
      next.dieKind = 'lightning';
      next.chainFrom = from;
      from = next;
    }
  }

  private poisonCloud(struck: Bat, rest: readonly Bat[]): void {
    const poison = BATS.poison;
    const centre = this.cloudCentre.copy(struck.position);
    for (const other of rest) centre.add(other.position);
    centre.divideScalar(rest.length + 1);
    let radius = centre.distanceTo(struck.position);
    for (const other of rest) {
      radius = Math.max(radius, centre.distanceTo(other.position));
    }
    this.effects?.spawnPoisonCloud(
      centre,
      THREE.MathUtils.clamp(
        radius + poison.cloudMargin,
        poison.cloudMinRadius,
        poison.cloudMaxRadius,
      ),
    );
    for (const other of rest) {
      other.dieIn = Bats.pick(poison.sickTime);
      other.dieKind = 'poison';
      other.trailIn = 0;
    }
  }

  private chainDie(bat: Bat): void {
    switch (bat.dieKind) {
      case 'lightning':
        if (bat.chainFrom) {
          this.effects?.spawnChainBolt(bat.chainFrom.position, bat.position);
        }
        this.die(bat, 'lightning', BATS.lightning.burstScale);
        break;
      case 'poison':
        this.die(bat, 'poison', BATS.poison.dropBurstScale);
        break;
      case 'fire':
      case 'basic':
        this.die(bat, bat.dieKind, BATS.chainBurstScale);
        break;
    }
  }

  private updateHealthBars(delta: number): void {
    for (const bat of this.bats) {
      const isLocked = bat.position === this.locked;
      if (!bat.swarm.isActive || (bat.cuts === 0 && !isLocked)) continue;
      const isUp = bat.clock.state === BAT_STATE.fly;
      this.healthBars.show(
        bat.index,
        bat.position,
        isUp ? 1 - bat.cuts / BATS.hitsToKill : 0,
        isLocked ? 'locked' : 'none',
      );
    }
    this.healthBars.update(delta);
  }

  private cut(bat: Bat, blow: SwordBlow): void {
    bat.lastBlow = blow.id;
    bat.cuts += Math.ceil(blow.hits);
    if (bat.cuts >= BATS.hitsToKill) {
      this.die(bat, 'basic', 1);
      if (!Bats.isWiped(bat.swarm)) bat.swarm.refill = BATS.respawnTime;
      return;
    }
    const { speed, lift } = BATS.knock;
    bat.velocity.set(
      Math.sin(blow.yaw) * speed,
      lift,
      Math.cos(blow.yaw) * speed,
    );
    this.effects?.spawnBurstInAir(bat.position, 'basic', BATS.cutBurstScale);
  }

  private die(bat: Bat, kind: ArrowKind, scale: number): void {
    if (bat.clock.state !== BAT_STATE.fly) return;
    enterState(bat.clock, BAT_STATE.fall);
    bat.slide = 0;
    bat.isAfloat = false;
    bat.dieIn = -1;
    bat.chainFrom = null;
    bat.dieKind = kind;
    bat.trail =
      kind === 'poison'
        ? BATS.poison.trailTime
        : kind === 'lightning'
          ? BATS.lightning.trailTime
          : 0;
    bat.trailIn = 0;
    bat.velocity.multiplyScalar(Bats.DEATH_SLOWDOWN);
    bat.velocity.y = Math.max(bat.velocity.y, Bats.DEATH_LIFT);
    bat.spin = (Math.random() < 0.5 ? -1 : 1) * Bats.pick(Bats.DEATH_SPIN);
    bat.action.timeScale = Bats.DEATH_FLAP;
    if (scale > 0) this.effects?.spawnBurstInAir(bat.position, kind, scale);
    if (kind === 'fire') this.events.emit('burnt', bat.index);
    const { swarm } = bat;
    if (swarm.members.every((member) => member.clock.state !== BAT_STATE.fly)) {
      this.wiped(swarm);
    }
  }

  private wiped(swarm: Swarm): void {
    swarm.refill = 0;
    enterState(swarm.clock, SWARM_STATE.wiped);
    swarm.timer = BATS.respawnTime;
    this.cooldownUntil.set(swarm.index, Date.now() + BATS.respawnTime * 1000);
  }

  private updateDead(swarm: Swarm, delta: number, feet: THREE.Vector3): void {
    for (const bat of swarm.members) {
      const state: BatState = bat.clock.state;
      switch (state) {
        case BAT_STATE.fall:
          this.fall(bat, swarm, delta);
          break;
        case BAT_STATE.dead:
          this.lie(bat, swarm, delta, feet);
          break;
        case BAT_STATE.fly:
        case BAT_STATE.gone:
          break;
      }
    }
  }

  private fall(bat: Bat, swarm: Swarm, delta: number): void {
    bat.velocity.y -= BATS.fallGravity * delta;
    const drag = 1 - Math.min(1, delta * BATS.fallDrag);
    bat.velocity.x *= drag;
    bat.velocity.z *= drag;
    bat.position.addScaledVector(bat.velocity, delta);
    bat.roll += bat.spin * delta;
    bat.pitch += (BATS.fallPitch - bat.pitch) * Math.min(1, delta * 3);
    if (bat.trail > 0 && swarm.isActive) {
      bat.trail -= delta;
      bat.trailIn -= delta;
      if (bat.trailIn <= 0) {
        bat.trailIn = BATS.trailEvery.fall;
        if (bat.dieKind === 'poison') this.effects?.emitFumes(bat.position, 1);
        else this.effects?.emitZaps(bat.position, Bats.UP, 1);
      }
    }
    const ground = this.heightField.getHeight(bat.position.x, bat.position.z);
    const floor =
      Math.max(ground, WATER.level) + this.model.thickness + this.snowLift();
    if (bat.position.y <= floor) {
      if (ground >= WATER.level && this.slide(bat, delta)) {
        if (swarm.isActive) this.place(bat);
        return;
      }
      bat.position.y = floor;
      bat.isAfloat = ground < WATER.level;
      enterState(bat.clock, BAT_STATE.dead);
      bat.timer = BATS.corpseTime;
      bat.eyes.visible = false;
      bat.action.time = this.model.spreadTime;
      bat.action.timeScale = 0;
      bat.mixer.update(0);
      this.restPose(bat);
      bat.glintIn = Math.random() * 0.5;
    }
    if (swarm.isActive) this.place(bat);
  }

  private lie(
    bat: Bat,
    swarm: Swarm,
    delta: number,
    feet: THREE.Vector3,
  ): void {
    bat.timer -= delta;
    bat.glintIn -= delta;
    if (bat.glintIn <= 0 && swarm.isActive) {
      bat.glintIn = BATS.corpseGlintEvery;
      const before = bat.position.y;
      this.restPose(bat);
      if (Math.abs(before - bat.position.y) > 0.01) this.place(bat);
      const reach = BATS.corpseGlintRadius * BATS.corpseGlintRadius;
      if (bat.position.distanceToSquared(feet) < reach) {
        this.glintPoint.copy(bat.position);
        this.glintPoint.y += BATS.corpseGlintLift;
        this.effects?.emitSparkles(
          this.glintPoint,
          Bats.UP,
          Bats.SPARKLE_COUNT,
        );
      }
    }
    if (bat.isAfloat && swarm.isActive) this.float(bat);
    if (bat.timer <= 0) this.hide(bat);
  }

  private float(bat: Bat): void {
    const { height, rate } = BATS.floatBob;
    bat.position.y =
      WATER.level +
      this.model.restDrop * bat.holder.scale.x +
      BATS.corpseClearance +
      Math.sin(bat.timer * rate + bat.index) * height;
    this.place(bat);
  }

  private slide(bat: Bat, delta: number): boolean {
    const field = this.heightField;
    const probe = Bats.SLIDE_PROBE;
    const { x, z } = bat.position;
    const slopeX =
      (field.getHeight(x + probe, z) - field.getHeight(x - probe, z)) /
      (2 * probe);
    const slopeZ =
      (field.getHeight(x, z + probe) - field.getHeight(x, z - probe)) /
      (2 * probe);
    const slope = Math.hypot(slopeX, slopeZ);
    if (slope < BATS.corpseSlideSlope || bat.slide >= BATS.corpseSlideMax) {
      return false;
    }
    bat.slide += delta;
    const speed = Math.min(
      BATS.corpseSlideSpeed,
      Bats.SLIDE_BASE_SPEED + slope * Bats.SLIDE_SLOPE_SPEED,
    );
    bat.position.x -= (slopeX / slope) * speed * delta;
    bat.position.z -= (slopeZ / slope) * speed * delta;
    bat.position.y =
      Math.max(field.getHeight(bat.position.x, bat.position.z), WATER.level) +
      this.model.thickness +
      this.snowLift();
    bat.velocity.set(0, 0, 0);
    return true;
  }

  private restPose(bat: Bat): void {
    const field = this.heightField;
    const size = bat.holder.scale.x;
    const halfWidth = this.model.restHalfWidth * size;
    const halfLength = this.model.restHalfLength * size;
    const cos = Math.cos(bat.yaw);
    const sin = Math.sin(bat.yaw);
    const { x, z } = bat.position;
    const surfaceAt = (atX: number, atZ: number): number =>
      Math.max(field.getHeight(atX, atZ), WATER.level);
    const nose = surfaceAt(x + sin * halfLength, z + cos * halfLength);
    const tail = surfaceAt(x - sin * halfLength, z - cos * halfLength);
    const right = surfaceAt(x + cos * halfWidth, z - sin * halfWidth);
    const left = surfaceAt(x - cos * halfWidth, z + sin * halfWidth);
    const centre = surfaceAt(x, z);
    const limit = BATS.corpseRestPitch;
    bat.pitch = THREE.MathUtils.clamp(
      -Math.atan2(nose - tail, 2 * halfLength),
      -limit,
      limit,
    );
    bat.roll = THREE.MathUtils.clamp(
      Math.atan2(right - left, 2 * halfWidth),
      -limit,
      limit,
    );
    const ground = Math.max(centre, (nose + tail) / 2, (right + left) / 2);
    bat.position.y =
      ground +
      this.model.restDrop * size +
      BATS.corpseClearance +
      this.snowLift();
  }

  private hide(bat: Bat): void {
    enterState(bat.clock, BAT_STATE.gone);
    showBody(this.root, bat.holder, false);
  }

  private respawn(swarm: Swarm): void {
    if (this.dissolve.body?.swarm === swarm) this.finishCollect();
    this.cooldownUntil.delete(swarm.index);
    enterState(swarm.clock, SWARM_STATE.roost);
    swarm.refill = 0;
    for (const bat of swarm.members) this.revive(bat);
  }

  private refill(swarm: Swarm): void {
    swarm.refill = 0;
    for (const bat of swarm.members) {
      if (bat.clock.state !== BAT_STATE.fly) this.revive(bat);
    }
  }

  private revive(bat: Bat): void {
    if (bat === this.dissolve.body) this.finishCollect();
    bat.eyes.visible = true;
    bat.glide = 0;
    this.placeAtRoost(bat);
    bat.action.timeScale = BATS.flapRate.roost;
    showBody(this.root, bat.holder, bat.swarm.isActive);
  }

  private placeAtRoost(bat: Bat): void {
    const { swarm } = bat;
    const radius = Bats.loopRadius(bat);
    bat.position.set(
      swarm.x + Math.cos(bat.angle) * radius,
      swarm.groundY + Bats.loopHeight(bat),
      swarm.z + Math.sin(bat.angle) * radius,
    );
    bat.velocity
      .set(
        -Math.sin(bat.angle) * bat.direction,
        0,
        Math.cos(bat.angle) * bat.direction,
      )
      .multiplyScalar(BATS.roostSpeed);
    enterState(bat.clock, BAT_STATE.fly);
    bat.cuts = 0;
    bat.dieIn = -1;
    bat.chainFrom = null;
    bat.trail = 0;
    bat.roll = 0;
    bat.pitch = 0;
    bat.yaw = Math.atan2(bat.velocity.x, bat.velocity.z);
    this.place(bat);
  }

  private finishCollect(): void {
    const bat = this.dissolve.body;
    if (!bat) return;
    this.dissolve.stop();
    if (bat.clock.state === BAT_STATE.dead) this.hide(bat);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Bats.SAVE_PREFIX) || until <= now) continue;
      const swarm = this.swarms[Number(key.slice(Bats.SAVE_PREFIX.length))];
      if (!swarm) continue;
      this.cooldownUntil.set(swarm.index, until);
      enterState(swarm.clock, SWARM_STATE.wiped);
      swarm.timer = (until - now) / 1000;
      for (const bat of swarm.members) this.hide(bat);
    }
  }

  private createSwarms(setup: BatsSetup): void {
    const { fieldCount } = setup.placement;
    const roostRows = setup.placement.types[0] ?? new Float32Array();
    const batRows = setup.placement.types[1] ?? new Float32Array();
    const roost = Bats.ROOST_FIELDS;
    for (let i = 0; i * fieldCount < roostRows.length; i++) {
      const row = roostRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const x = row[roost.x] ?? 0;
      const z = row[roost.z] ?? 0;
      this.swarms.push({
        index: i,
        x,
        z,
        groundY: this.heightField.getHeight(x, z),
        members: [],
        centre: new THREE.Vector3(),
        centreVelocity: new THREE.Vector3(),
        chargeDirection: new THREE.Vector3(),
        clock: createStateClock<SwarmState>(SWARM_STATE.roost),
        phase: PACK_PHASE.gather,
        phaseTime: 0,
        nextHold: 0,
        sway: 0,
        hasBitten: false,
        isActive: false,
        timer: 0,
        refill: 0,
      });
    }
    const fields = Bats.BAT_FIELDS;
    for (let i = 0; i * fieldCount < batRows.length; i++) {
      const row = batRows.subarray(i * fieldCount, (i + 1) * fieldCount);
      const swarm = this.swarms[row[fields.roost] ?? 0];
      if (!swarm) continue;
      const body = this.model.createBody(
        row[fields.variant] ?? 0,
        row[fields.size] ?? 1,
        row[fields.clipTime] ?? 0,
      );
      const bat: Bat = {
        ...body,
        index: this.bats.length,
        swarm,
        clock: createStateClock<BatState>(BAT_STATE.fly),
        position: new THREE.Vector3(),
        velocity: new THREE.Vector3(),
        slot: new THREE.Vector3(
          row[fields.slotX] ?? 0,
          row[fields.slotY] ?? 0,
          row[fields.slotZ] ?? 0,
        ),
        flapMultiplier: row[fields.flapMultiplier] ?? 1,
        yaw: 0,
        pitch: 0,
        roll: 0,
        spin: 0,
        angle: row[fields.angle] ?? 0,
        direction: row[fields.direction] ?? 1,
        radiusShare: row[fields.radiusShare] ?? 0,
        heightShare: row[fields.heightShare] ?? 0,
        bob: row[fields.bob] ?? 0,
        glide: 0,
        glideIn: row[fields.glideIn] ?? 1,
        dieIn: -1,
        dieKind: 'basic',
        chainFrom: null,
        trail: 0,
        trailIn: 0,
        slide: 0,
        isAfloat: false,
        timer: 0,
        glintIn: 0,
        cuts: 0,
        lastBlow: 0,
      };
      this.placeAtRoost(bat);
      swarm.members.push(bat);
      this.bats.push(bat);
    }
  }

  private static loopRadius(bat: Bat): number {
    return BATS.roostRadius.min + BATS.roostRadius.range * bat.radiusShare;
  }

  private static loopHeight(bat: Bat): number {
    return BATS.roostHeight.min + BATS.roostHeight.range * bat.heightShare;
  }

  private static isWiped(swarm: Swarm): boolean {
    return swarm.clock.state === SWARM_STATE.wiped;
  }

  private static canStrike(bat: Bat): boolean {
    return bat.clock.state === BAT_STATE.fly && bat.dieIn < 0;
  }

  private static nearest(
    { position }: Bat,
    bats: readonly Bat[],
    count: number,
  ): Bat[] {
    return [...bats]
      .sort(
        (a, b) =>
          a.position.distanceToSquared(position) -
          b.position.distanceToSquared(position),
      )
      .slice(0, count);
  }

  private static pick(range: {
    readonly min: number;
    readonly range: number;
  }): number {
    return range.min + Math.random() * range.range;
  }

  private static clampedRay(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    centre: THREE.Vector3,
  ): number {
    let along =
      (centre.x - origin.x) * direction.x +
      (centre.y - origin.y) * direction.y +
      (centre.z - origin.z) * direction.z;
    along = THREE.MathUtils.clamp(along, 0, length);
    const x = origin.x + direction.x * along - centre.x;
    const y = origin.y + direction.y * along - centre.y;
    const z = origin.z + direction.z * along - centre.z;
    return x * x + y * y + z * z <= BATS.hitRadius * BATS.hitRadius
      ? along
      : -1;
  }

  private findCollectable(feet: THREE.Vector3): Bat | null {
    let nearest: Bat | null = null;
    let nearestDistance = BATS.collectRadius * BATS.collectRadius;
    for (const swarm of this.swarms) {
      if (!swarm.isActive) continue;
      for (const bat of swarm.members) {
        if (bat.clock.state !== BAT_STATE.dead || bat === this.dissolve.body) {
          continue;
        }
        const distance =
          (bat.position.x - feet.x) ** 2 + (bat.position.z - feet.z) ** 2;
        if (distance > nearestDistance) continue;
        nearest = bat;
        nearestDistance = distance;
      }
    }
    return nearest;
  }
}
