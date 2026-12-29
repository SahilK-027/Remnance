import * as THREE from 'three';
import { DEER, DEER_ROLE, DEER_STATE, REST_PHASE } from '../../../Config/deer';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type { TimeRange } from '../../../Types/animals';
import type {
  Deer,
  DeerClipName,
  DeerEvents,
  DeerGait,
  DeerHerd,
  DeerPlay,
  DeerPoint,
  DeerReach,
} from '../../../Types/deer';
import type EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { smoothHeading, turnToward } from '../../Sim/Movement/turning';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type Regions from '../../Sim/Regions/Regions';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';
import DeerRoutes from './DeerRoutes';
import DeerWater from './DeerWater';

export default class DeerBehaviour {
  private static readonly FULL_TURN = Math.PI * 2;
  private static readonly WEAVE_MAIN = 0.65; // share of the swing in the main wave, the rest in a slower one so it never repeats
  private static readonly WEAVE_SLOW = 0.43; // rate of the slower wave over the main one
  private static readonly WEAVE_OFFSET = 2.1;
  private static readonly QUARTER_TURN = Math.PI / 2;
  private static readonly MIN_PIVOT_SHARE = 0.6; // of the turn clip a short standing turn still takes
  private static readonly SLOPE_STEP = 1;
  private static readonly SPOT_TRIES = 6;
  private static readonly PATH_CHECKS = [0.25, 0.5, 0.75, 1]; // shares of the way tested for open ground
  private static readonly FLEE_LEASH_WEIGHT = 0.5; // score lost per m past the leash
  private static readonly FLEE_TRAVEL_WEIGHT = 0.35; // score lost per m of running
  private static readonly FLEE_LEAST = 14; // distance a way out has to gain, else it runs past the threat
  private static readonly WAY_POINT = 5; // from a turning point where it heads for the next
  private static readonly WAY_SPREAD = 0.25; // share of its place in the herd it keeps at a turning point
  private static readonly FLEE_REPICK = 20;
  private static readonly ARRIVED_REPICK = 1.5;
  private static readonly HERD_ARRIVED = 10;
  private static readonly FLEE_MIN_HOLD = 1;
  private static readonly FLEE_ARRIVE = 4;
  private static readonly EASE_IN = 0.8; // of the speed it could still brake from, so a run ends in a trot
  private static readonly FAWN_FLEE_SHARE = 0.92;
  private static readonly LOOKOUT_ALERT_SHARE = 0.5;
  private static readonly PRESSED_SHARE = 0.8;
  private static readonly LOOK_AHEAD = 1.5;
  private static readonly LOOK_NEAR = 0.6;
  private static readonly CORNER_SHARE = 0.45; // of its speed it keeps while it still faces a cliff or water
  private static readonly DETOURS = [
    0, 0.25, -0.25, 0.5, -0.5, 1, -1, 1.5, -1.5, 2.2, -2.2,
  ]; // turns off the heading tried when the way ahead is blocked
  private static readonly SLIDES = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]; // turns off its step for a deer to slip round a stone it touches
  private static readonly STONE_STEP = 0.5; // between the spots tested for stones
  private static readonly STONE_BRAKE = 1.2; // how close ahead a stone slows it down
  private static readonly ROUTE_STONE = 0.6; // how deep inside a stone a route goes round it, smaller ones are passed on the way
  private static readonly LOOK_AHEAD_TIME = 0.6;
  private static readonly GAITS = ['walk', 'trot', 'sprint', 'leap'] as const;
  private static readonly BLOCKED_REPICK = 0.5;

  private readonly heightField: HeightField;
  private readonly navGrid: NavGrid;
  private readonly regions: Regions;
  private readonly events: EventEmitter<DeerEvents>;
  private readonly landRadius: number;
  private readonly routes: DeerRoutes;
  private readonly water: DeerWater;
  private readonly alive: Deer[]; // reused each herd update, the herd's living members

  public constructor(
    heightField: HeightField,
    navGrid: NavGrid,
    regions: Regions,
    events: EventEmitter<DeerEvents>,
  ) {
    this.heightField = heightField;
    this.navGrid = navGrid;
    this.regions = regions;
    this.events = events;
    this.alive = [];
    this.landRadius =
      TERRAIN.islandRadius - TERRAIN.beachWidth - DEER.coastMargin;
    this.routes = new DeerRoutes(
      (x, z, region) =>
        this.passable(x, z, region) &&
        navGrid.overlap(x, z) < DeerBehaviour.ROUTE_STONE,
    );
    this.water = new DeerWater(
      heightField,
      (x, z, region) => this.passable(x, z, region) && !this.isInStone(x, z),
    );
  }

  public startAlarm(
    herd: DeerHerd,
    threatX: number,
    threatZ: number,
    isStartled: boolean,
  ): void {
    herd.isPanicked ||= isStartled;
    herd.isWatching = false;
    if (!herd.isFleeing) {
      herd.isFleeing = true;
      herd.isResting = false;
      herd.calmTimer = 0;
      this.pickFleePoint(herd, threatX, threatZ);
      this.warn(herd);
    }
    for (const animal of herd.members) {
      if (!DeerBehaviour.isAlive(animal)) continue;
      animal.drink = null;
      animal.sips = 0;
      const { state } = animal.clock;
      if (state === DEER_STATE.flee) continue;
      if (state === DEER_STATE.rest) {
        this.rouse(animal);
        continue;
      }
      if (isStartled) {
        this.startFleeing(animal);
        if (animal.hits === 0) animal.react = rollRange(DEER.react.startle);
        continue;
      }
      if (state === DEER_STATE.alert) continue;
      enterState(animal.clock, DEER_STATE.alert);
      animal.wantsRest = false;
      animal.senseTime = 0;
      animal.timer = rollRange(DEER.alertTime);
      animal.react = rollRange(DEER.react.alarm);
      if (animal === herd.lookout) {
        animal.timer *= DeerBehaviour.LOOKOUT_ALERT_SHARE;
        animal.react = 0;
      }
    }
  }

  public walkable(x: number, z: number, region: number): boolean {
    const { heightField } = this;
    if (x * x + z * z > this.landRadius * this.landRadius) return false;
    if (heightField.getHeight(x, z) < WATER.level + DEER.minAboveWater) {
      return false;
    }
    if (this.slope(x, z) > DEER.maxSlope || this.isInStone(x, z)) return false;
    return this.clearOfBorder(x, z, region, DEER.borderMargin);
  }

  public passable(x: number, z: number, region: number): boolean {
    if (x * x + z * z > this.landRadius * this.landRadius) return false;
    const ground = this.heightField.getHeight(x, z);
    if (ground < WATER.level + DEER.stepAboveWater) return false;
    if (this.slope(x, z) > DEER.cliffSlope) return false;
    return this.clearOfBorder(x, z, region, DEER.stepBorderMargin);
  }

  public canStep(
    from: DeerPoint,
    x: number,
    z: number,
    region: number,
  ): boolean {
    return this.passable(x, z, region) && !this.isStoneInWay(from, x, z);
  }

  public startGrazing(animal: Deer): void {
    enterState(animal.clock, DEER_STATE.graze);
    if (animal.speed > DEER.gait.standing) animal.timer = rollRange(DEER.pause);
    else this.chooseGrazeClip(animal);
  }

  public makeRoom(animal: Deer, other: Deer): void {
    if (
      animal.clock.state !== DEER_STATE.graze ||
      this.distanceToPlace(animal) > DEER.arrive
    )
      return;
    const away = Math.atan2(animal.x - other.x, animal.z - other.z);
    const x = animal.x + Math.sin(away) * DEER.separation;
    const z = animal.z + Math.cos(away) * DEER.separation;
    if (this.walkable(x, z, animal.herd.region)) this.claim(animal, x, z);
  }

  public settle(herd: DeerHerd): void {
    herd.isFleeing = false;
    herd.isPanicked = false;
    herd.calmTimer = 0;
    const nearest = this.nearestToMiddle(herd);
    herd.x = nearest?.x ?? herd.fleeX;
    herd.z = nearest?.z ?? herd.fleeZ;
    herd.route = [];
    herd.driftX = herd.x;
    herd.driftZ = herd.z;
    herd.driftTimer = rollRange(DEER.drift.time);
    for (const animal of herd.members) {
      if (!DeerBehaviour.isAlive(animal)) continue;
      if (animal.clock.state === DEER_STATE.rest) continue;
      enterState(animal.clock, DEER_STATE.graze);
      animal.timer = rollRange(DEER.pause);
      animal.isWary = Math.random() < DEER.waryShare;
      this.claim(animal, animal.x, animal.z);
    }
  }

  public play(
    animal: Deer,
    name: DeerClipName,
    {
      rate = 1,
      isOnce = false,
      from = 0,
      fade = DEER.crossfade,
    }: DeerPlay = {},
  ): void {
    const action = animal.actions[name];
    action.timeScale = rate;
    if (animal.current === action) return;
    action.reset();
    action.time = from;
    action.setLoop(isOnce ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = isOnce;
    action.play();
    animal.current?.crossFadeTo(action, fade, false);
    animal.current = action;
  }

  public updateHerd(
    herd: DeerHerd,
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
    isPanicking: boolean,
    isNight: boolean,
  ): void {
    const alive = this.alive;
    alive.length = 0;
    let nearest = Infinity;
    for (const animal of herd.members) {
      if (!DeerBehaviour.isAlive(animal)) continue;
      alive.push(animal);
      nearest = Math.min(
        nearest,
        Math.hypot(animal.x - threatX, animal.z - threatZ),
      );
    }
    if (alive.length === 0) return;
    this.updateLookout(herd, alive, delta);
    if (herd.isFleeing) {
      const pressed = nearest < fearRadius * DeerBehaviour.PRESSED_SHARE;
      if ((isPanicking && nearest < fearRadius) || pressed) {
        herd.isPanicked = true;
      }
      this.updateFlight(herd, alive, delta, threatX, threatZ, fearRadius);
      return;
    }
    const lookout = herd.lookout;
    const noticed =
      nearest < fearRadius ||
      (lookout !== null &&
        DeerBehaviour.isAlive(lookout) &&
        Math.hypot(lookout.x - threatX, lookout.z - threatZ) <
          fearRadius * DEER.lookoutReach);
    if (noticed) {
      this.startAlarm(herd, threatX, threatZ, isPanicking);
      return;
    }
    herd.isWatching = nearest < fearRadius * DEER.watchShare;
    if (herd.isWatching) return;
    this.updateCall(herd, alive, delta);
    this.updateDrift(herd, delta);
    this.updateRest(herd, alive, delta, isNight);
    if (!isNight && !herd.isResting) this.updateThirst(herd, alive, delta);
  }

  public update(
    animal: Deer,
    delta: number,
    threatX: number,
    threatZ: number,
  ): void {
    const { herd } = animal;
    let targetSpeed = 0;
    let wantedYaw = animal.yaw;
    if (animal.pivotDuration > 0) {
      if (animal.clock.state === animal.pivotState) {
        if (animal.pivotState === DEER_STATE.alert) animal.timer -= delta;
        this.stepPivot(animal, delta);
        return;
      }
      animal.pivotDuration = 0;
    }
    animal.senseWait -= delta;
    const isCalm =
      animal.clock.state === DEER_STATE.graze ||
      animal.clock.state === DEER_STATE.alert;
    if (isCalm && animal.speed > DEER.gait.standing) {
      this.move(animal, delta, wantedYaw, 0);
      this.matchGait(animal, delta, 0);
      return;
    }

    switch (animal.clock.state) {
      case DEER_STATE.graze: {
        if (animal.senseTime > 0) {
          animal.senseTime -= delta;
          if (animal.senseTime <= 0) animal.timer = rollRange(DEER.pause);
          break;
        }
        if (animal.isWary) {
          wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
          const offset = shortestAngle(animal.yaw, wantedYaw);
          if (Math.abs(offset) > DEER.pivotMin) break;
          animal.isWary = false;
          this.sense(animal, false);
          break;
        }
        if (herd.isWatching && animal.react <= 0) {
          if (!animal.hasSensed) {
            animal.hasSensed = true;
            if (animal.senseWait <= 0) {
              this.sense(animal, false);
              break;
            }
          }
          if (this.stares(animal, delta)) {
            if (DeerBehaviour.isHeadDown(animal)) {
              this.sense(animal, true);
              break;
            }
            wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
            if (animal.current !== animal.actions.idle) {
              this.play(animal, 'idle');
            }
            break;
          }
          animal.timer -= delta;
          if (animal.timer <= 0) this.chooseGrazeClip(animal);
          break;
        }
        if (herd.isWatching || animal.wantsRest) animal.react -= delta;
        else {
          animal.react = this.watchReact(animal);
          animal.glance = 0;
          animal.hasSensed = false;
        }
        const isHeadUp = !DeerBehaviour.isHeadDown(animal);
        if (animal.wantsRest && animal.react <= 0 && isHeadUp) {
          this.lieDown(animal);
          break;
        }
        animal.timer -= delta;
        animal.slotTimer -= delta;
        if (animal.slotTimer <= 0) this.pickSlot(animal);
        const distance = this.distanceToPlace(animal);
        const isLeaving = distance > DEER.arrive * 2 && animal.sips === 0;
        if (isLeaving && !herd.isResting && isHeadUp) {
          enterState(animal.clock, DEER_STATE.walk);
        } else if (animal.timer <= 0) {
          this.chooseGrazeClip(animal);
        }
        break;
      }
      case DEER_STATE.walk: {
        const way = this.wayPoint(animal);
        if (!way && this.reachWater(animal)) break;
        const [placeX, placeZ] = way ? [way.x, way.z] : this.place(animal);
        const toX = placeX - animal.x;
        const toZ = placeZ - animal.z;
        const distance = Math.hypot(toX, toZ);
        const isPlace = !way && !animal.drink;
        if (isPlace && this.isInStone(placeX, placeZ)) {
          DeerBehaviour.scatter(animal);
          break;
        }
        const isCrowded =
          isPlace &&
          distance < DEER.arrive * 3 &&
          this.isCrowded(animal, placeX, placeZ);
        if (isPlace && (distance < DEER.arrive || isCrowded)) {
          if (isCrowded) this.settleHere(animal);
          this.startGrazing(animal);
          break;
        }
        wantedYaw = Math.atan2(toX, toZ);
        const { walk, trot } = animal.breed.size.speeds;
        const gap =
          animal.role === DEER_ROLE.fawn
            ? DEER.trotGap.fawn
            : DEER.trotGap.adult;
        const isTrotting = animal.current === animal.actions.trot;
        targetSpeed =
          (!animal.drink && distance > (isTrotting ? gap / 2 : gap)
            ? trot
            : walk) *
          animal.scale *
          animal.pace;
        break;
      }
      case DEER_STATE.rest:
        this.stepRest(animal, delta);
        break;
      case DEER_STATE.alert:
        if (animal.react > 0) {
          animal.react -= delta;
          break;
        }
        animal.timer -= delta;
        if (animal.senseTime <= 0 && DeerBehaviour.isHeadDown(animal))
          this.sense(animal, true);
        if (animal.senseTime > 0) {
          animal.senseTime -= delta;
          break;
        }
        if (animal.current !== animal.actions.idle) this.play(animal, 'idle');
        wantedYaw += THREE.MathUtils.clamp(
          shortestAngle(
            animal.yaw,
            Math.atan2(threatX - animal.x, threatZ - animal.z),
          ),
          -DEER.pivotMin,
          DEER.pivotMin,
        );
        if (animal.timer <= 0) this.startFleeing(animal);
        break;
      case DEER_STATE.flee: {
        const way = this.wayPoint(animal);
        const spread =
          animal.slotDistance * (way ? DeerBehaviour.WAY_SPREAD : 1);
        const goalX = way?.x ?? herd.fleeX;
        const goalZ = way?.z ?? herd.fleeZ;
        const placeX = goalX + Math.sin(animal.slotAngle) * spread;
        const placeZ = goalZ + Math.cos(animal.slotAngle) * spread;
        const isTaken = this.isInStone(placeX, placeZ);
        const toX = (isTaken ? goalX : placeX) - animal.x;
        const toZ = (isTaken ? goalZ : placeZ) - animal.z;
        if (animal.react > 0) {
          animal.react -= delta;
          break;
        }
        const distance = Math.hypot(toX, toZ);
        if (!way && distance < DeerBehaviour.FLEE_ARRIVE) {
          wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
          break;
        }
        const { fleeWeave } = DEER;
        animal.weavePhase += delta * fleeWeave.rate;
        wantedYaw =
          Math.atan2(toX, toZ) +
          fleeWeave.angle *
            (animal.hits > 0 ? fleeWeave.wounded : 1) *
            (Math.sin(
              animal.weavePhase + animal.index * DeerBehaviour.WEAVE_OFFSET,
            ) *
              DeerBehaviour.WEAVE_MAIN +
              Math.sin(
                animal.weavePhase * DeerBehaviour.WEAVE_SLOW + animal.index,
              ) *
                (1 - DeerBehaviour.WEAVE_MAIN));
        targetSpeed =
          (herd.isPanicked
            ? DEER.fleeSpeed * (animal.hits > 0 ? DEER.woundedShare : 1)
            : DEER.trotAwaySpeed) *
          (animal.role === DEER_ROLE.fawn ? DeerBehaviour.FAWN_FLEE_SHARE : 1) *
          animal.pace;
        targetSpeed = Math.min(
          targetSpeed,
          Math.max(
            animal.breed.size.speeds.trot * animal.scale,
            way
              ? Infinity
              : Math.sqrt(2 * DEER.gait.slowDown.run * distance) *
                  DeerBehaviour.EASE_IN,
          ),
        );
        break;
      }
      case DEER_STATE.dying:
      case DEER_STATE.dead:
      case DEER_STATE.gone:
        return;
    }

    if (targetSpeed > 0) wantedYaw = this.steerClear(animal, wantedYaw);
    this.move(animal, delta, wantedYaw, targetSpeed);
    this.matchGait(animal, delta, targetSpeed);
  }

  private updateLookout(
    herd: DeerHerd,
    alive: readonly Deer[],
    delta: number,
  ): void {
    herd.lookoutTimer -= delta;
    const current = herd.lookout;
    if (herd.lookoutTimer > 0 && current && DeerBehaviour.isAlive(current)) {
      return;
    }
    const adults = alive.filter(
      (animal) =>
        animal.role !== DEER_ROLE.fawn &&
        animal.clock.state !== DEER_STATE.rest,
    );
    const others = adults.filter((animal) => animal !== current);
    const pool = others.length > 0 ? others : adults;
    herd.lookout = pool[Math.floor(Math.random() * pool.length)] ?? null;
    herd.lookoutTimer = rollRange(DEER.lookoutTime);
    const { lookout } = herd;
    if (
      lookout?.clock.state === DEER_STATE.graze &&
      !DeerBehaviour.isHeadDown(lookout)
    ) {
      this.chooseGrazeClip(lookout);
    }
  }

  private updateFlight(
    herd: DeerHerd,
    alive: readonly Deer[],
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
  ): void {
    const calm = herd.isPanicked ? DEER.calmRadius.panic : DEER.calmRadius.calm;
    const allClear = alive.every(
      (animal) =>
        (animal.x - threatX) ** 2 + (animal.z - threatZ) ** 2 > calm * calm,
    );
    if (allClear) {
      herd.calmTimer += delta;
      if (herd.calmTimer > DEER.calmDelay) this.settle(herd);
      return;
    }
    herd.calmTimer = 0;
    herd.fleeTimer -= delta;
    const [middleX, middleZ] = DeerBehaviour.middle(herd, alive);
    const arrived =
      Math.hypot(middleX - herd.fleeX, middleZ - herd.fleeZ) <
      DeerBehaviour.HERD_ARRIVED;
    if (arrived) {
      herd.isPanicked = false;
      herd.fleeTimer = Math.min(herd.fleeTimer, DeerBehaviour.ARRIVED_REPICK);
    }
    const cornered =
      herd.fleeTimer <
        DeerBehaviour.FLEE_REPICK - DeerBehaviour.FLEE_MIN_HOLD &&
      alive.some(
        (animal) =>
          (animal.x - threatX) ** 2 + (animal.z - threatZ) ** 2 <
          fearRadius * fearRadius,
      ) &&
      (arrived || this.isCutOff(herd, middleX, middleZ, threatX, threatZ));
    if (herd.fleeTimer <= 0 || cornered) {
      this.pickFleePoint(herd, threatX, threatZ);
    }
  }

  private warn(herd: DeerHerd): void {
    const { lookout } = herd;
    const caller =
      lookout && DeerBehaviour.isAlive(lookout)
        ? lookout
        : herd.members.find((animal) => DeerBehaviour.isAlive(animal));
    if (!caller) return;
    const { role } = caller;
    this.events.emit('called', { at: caller, role, mood: 'alarm' });
  }

  private updateCall(
    herd: DeerHerd,
    alive: readonly Deer[],
    delta: number,
  ): void {
    herd.callTimer -= delta;
    if (herd.callTimer > 0) return;
    herd.callTimer = rollRange(DEER.callGap);
    const stag = alive.find(
      ({ role, clock }) =>
        role === DEER_ROLE.stag && clock.state !== DEER_STATE.rest,
    );
    if (!stag) return;
    this.events.emit('called', { at: stag, role: stag.role, mood: 'calm' });
  }

  private updateDrift(herd: DeerHerd, delta: number): void {
    herd.driftTimer -= delta;
    if (herd.driftTimer <= 0) {
      herd.driftTimer = rollRange(DEER.drift.time);
      const spot = this.findSpot(herd, herd.homeX, herd.homeZ, DEER.roamRadius);
      if (spot) [herd.driftX, herd.driftZ] = spot;
      else this.walkHome(herd);
    }
    const toX = herd.driftX - herd.x;
    const toZ = herd.driftZ - herd.z;
    const distance = Math.hypot(toX, toZ);
    if (distance < 0.01) return;
    const step = Math.min(distance, DEER.drift.speed * delta);
    const nextX = herd.x + (toX / distance) * step;
    const nextZ = herd.z + (toZ / distance) * step;
    if (!this.canStep(herd, nextX, nextZ, herd.region)) {
      herd.driftTimer = 0;
      return;
    }
    herd.x = nextX;
    herd.z = nextZ;
  }

  private updateRest(
    herd: DeerHerd,
    alive: readonly Deer[],
    delta: number,
    isNight: boolean,
  ): void {
    if (isNight) {
      if (!herd.isResting) this.beginRest(herd, alive, DEER.night.share);
      herd.restTimer = rollRange(DEER.night.wake);
      return;
    }
    herd.restTimer -= delta;
    if (herd.restTimer > 0) return;
    if (herd.isResting) {
      herd.isResting = false;
      herd.restTimer = rollRange(DEER.rest.every);
      for (const animal of alive) {
        animal.wantsRest = false;
        if (animal.clock.state === DEER_STATE.rest) {
          animal.react = rollRange(DEER.react.rest);
        }
      }
      return;
    }
    this.beginRest(herd, alive, DEER.rest.share);
    herd.restTimer = rollRange(DEER.rest.length);
  }

  private beginRest(
    herd: DeerHerd,
    alive: readonly Deer[],
    share: number,
  ): void {
    herd.isResting = true;
    for (const animal of alive) {
      if (
        animal === herd.lookout ||
        animal.clock.state > DEER_STATE.walk ||
        Math.random() > share
      ) {
        continue;
      }
      animal.wantsRest = true;
      animal.react = rollRange(DEER.react.rest);
    }
  }

  private lieDown(animal: Deer): void {
    animal.wantsRest = false;
    enterState(animal.clock, DEER_STATE.rest);
    animal.restPhase = REST_PHASE.down;
    animal.timer = animal.breed.clips.lieDown.duration;
    this.play(animal, 'lieDown', { isOnce: true });
  }

  private stares(animal: Deer, delta: number): boolean {
    if (animal === animal.herd.lookout) return true;
    if (animal.glance > 0) {
      animal.glance -= delta;
      if (animal.glance > 0) return true;
      animal.glance = -rollRange(DEER.glance.away);
      this.chooseGrazeClip(animal);
      return false;
    }
    animal.glance += delta;
    if (animal.glance < 0) return false;
    animal.glance = rollRange(DEER.glance.stare);
    return true;
  }

  private watchReact(animal: Deer): number {
    return animal === animal.herd.lookout ? 0 : rollRange(DEER.react.watch);
  }

  private stepRest(animal: Deer, delta: number): void {
    if (animal.restPhase === REST_PHASE.lying) {
      if (animal.herd.isResting) return;
      animal.react -= delta;
      if (animal.react > 0) return;
      animal.restPhase = REST_PHASE.up;
      animal.timer = animal.breed.clips.standUp.duration;
      this.play(animal, 'standUp', { isOnce: true });
      return;
    }
    animal.timer -= delta;
    if (animal.timer > 0) return;
    if (animal.restPhase === REST_PHASE.up) {
      if (animal.herd.isFleeing) this.startFleeing(animal);
      else this.startGrazing(animal);
      return;
    }
    animal.restPhase = REST_PHASE.lying;
    animal.timer = Infinity;
    this.play(animal, 'lie');
  }

  private startFleeing(animal: Deer): void {
    enterState(animal.clock, DEER_STATE.flee);
    animal.timer = 0;
    animal.react = 0;
    animal.senseTime = 0;
    animal.isWary = false;
    animal.hasTurned = false;
    animal.leapWait = rollRange(DEER.leap.every);
    DeerBehaviour.scatter(animal);
  }

  private rouse(animal: Deer): void {
    const { from, to, rate } = DEER.rouse;
    const { lieDown, standUp } = animal.actions;
    const isRising = animal.current === standUp;
    const lain =
      animal.current === lieDown
        ? lieDown.time / animal.breed.clips.lieDown.duration
        : 1;
    const start = isRising ? standUp.time : to + (from - to) * lain;
    animal.restPhase = REST_PHASE.up;
    animal.timer = Math.max(0, to - start) / rate;
    this.play(animal, 'standUp', { rate, isOnce: true, from: start });
  }

  private sense(animal: Deer, isStartled: boolean): void {
    const { alert } = animal.actions;
    const { startle, headUp } = DEER.sense;
    const isPlaying = animal.current === alert;
    const standing = DeerBehaviour.isHeadDown(animal) ? 0 : headUp;
    const from = isStartled ? startle.from : standing;
    const to = isStartled ? startle.to : alert.getClip().duration;
    this.play(animal, 'alert', { isOnce: true, from });
    animal.senseTime = to - (isPlaying ? alert.time : from);
    if (!isStartled) animal.senseWait = rollRange(DEER.sense.every);
  }

  private chooseGrazeClip(animal: Deer): void {
    if (animal.sips > 0) {
      animal.sips--;
      const { duration } = animal.breed.clips.graze;
      animal.timer = duration;
      animal.slotTimer = duration + DEER.pause.min;
      this.play(animal, 'graze');
      return;
    }
    const watching = animal === animal.herd.lookout;
    const looks = watching || Math.random() < DEER.lookChance;
    const name: DeerClipName = looks
      ? Math.random() < 0.5
        ? 'look'
        : 'idle'
      : 'graze';
    animal.timer = looks
      ? rollRange(DEER.grazeTime)
      : animal.breed.clips.graze.duration;
    this.play(animal, name);
  }

  private pickFleePoint(
    herd: DeerHerd,
    threatX: number,
    threatZ: number,
  ): void {
    herd.fleeTimer = DeerBehaviour.FLEE_REPICK;
    const start = this.nearestToMiddle(herd);
    if (!start) return;
    const wanted = herd.isPanicked
      ? DEER.fleeDistance.panic
      : DEER.fleeDistance.calm;
    const gapTo = (x: number, z: number): number =>
      Math.hypot(x - threatX, z - threatZ);
    const startGap = gapTo(start.x, start.z);
    const canEnd = (x: number, z: number): boolean =>
      this.walkable(x, z, herd.region);
    const score = (x: number, z: number, travelled: number): number =>
      Math.min(gapTo(x, z), wanted + startGap) -
      travelled * DeerBehaviour.FLEE_TRAVEL_WEIGHT -
      Math.max(
        0,
        Math.hypot(x - herd.homeX, z - herd.homeZ) - DEER.leashRadius,
      ) *
        DeerBehaviour.FLEE_LEASH_WEIGHT;
    const ahead = this.routes.find(start, herd.region, {
      radius: DEER.fleeReach,
      canPass: (x, z, travelled) => travelled < gapTo(x, z) / DEER.fleeLead,
      canEnd,
      score,
    });
    const end = ahead?.at(-1);
    const isEnough =
      end &&
      Math.hypot(end.x - start.x, end.z - start.z) > DeerBehaviour.FLEE_LEAST;
    const leastGap = Math.min(DEER.fleePass, startGap);
    const past = isEnough
      ? null
      : this.routes.find(start, herd.region, {
          radius: DEER.fleeReach,
          canPass: (x, z) => gapTo(x, z) >= leastGap,
          canEnd,
          score,
        });
    this.followRoute(herd, past ?? ahead ?? []);
    const last = herd.route.at(-1) ?? start;
    herd.fleeX = last.x;
    herd.fleeZ = last.z;
    herd.route = herd.route.slice(0, -1);
  }

  private followRoute(herd: DeerHerd, route: readonly DeerPoint[]): void {
    herd.route = route;
    for (const animal of herd.members) animal.routeStep = 0;
  }

  private isCutOff(
    herd: DeerHerd,
    x: number,
    z: number,
    threatX: number,
    threatZ: number,
  ): boolean {
    const step = Math.min(
      ...herd.members
        .filter((animal) => DeerBehaviour.isAlive(animal))
        .map((animal) => animal.routeStep),
    );
    let travelled = 0;
    let fromX = x;
    let fromZ = z;
    const left = [...herd.route.slice(step), { x: herd.fleeX, z: herd.fleeZ }];
    return left.some((point) => {
      travelled += Math.hypot(point.x - fromX, point.z - fromZ);
      fromX = point.x;
      fromZ = point.z;
      return (
        Math.hypot(point.x - threatX, point.z - threatZ) <
        travelled * DEER.fleeLead
      );
    });
  }

  private wayPoint(animal: Deer): DeerPoint | null {
    const { herd } = animal;
    const isFollowing =
      animal.clock.state !== DEER_STATE.flee &&
      DeerBehaviour.anchor(animal) !== herd;
    if (isFollowing) return null;
    for (;;) {
      const point = herd.route[animal.routeStep];
      if (!point) return null;
      const next = herd.route[animal.routeStep + 1];
      const isNear =
        Math.hypot(point.x - animal.x, point.z - animal.z) <
        DeerBehaviour.WAY_POINT;
      if (!isNear && !(next && this.routes.canSee(animal, next, herd.region)))
        return point;
      animal.routeStep++;
    }
  }

  private nearestToMiddle(herd: DeerHerd): Deer | null {
    const alive = herd.members.filter((animal) =>
      DeerBehaviour.isAlive(animal),
    );
    const [x, z] = DeerBehaviour.middle(herd, alive);
    let nearest: Deer | null = null;
    let least = Infinity;
    for (const animal of alive) {
      const distance = Math.hypot(animal.x - x, animal.z - z);
      if (distance >= least) continue;
      nearest = animal;
      least = distance;
    }
    return nearest;
  }

  private walkTo(
    herd: DeerHerd,
    reach: number,
    canEnd: DeerReach['canEnd'],
    score: DeerReach['score'],
  ): DeerPoint | null {
    const start = this.nearestToMiddle(herd);
    if (!start) return null;
    const route = this.routes.find(start, herd.region, {
      radius: reach,
      canPass: () => true,
      canEnd,
      score,
    });
    const end = route?.at(-1);
    if (!route || !end) return null;
    this.followRoute(herd, route.slice(0, -1));
    herd.x = end.x;
    herd.z = end.z;
    herd.driftX = end.x;
    herd.driftZ = end.z;
    for (const animal of herd.members) animal.slotTimer = 0;
    return end;
  }

  private walkHome(herd: DeerHerd): void {
    const { homeX, homeZ } = herd;
    const away = Math.hypot(herd.x - homeX, herd.z - homeZ);
    if (away < DEER.roamRadius) return;
    this.walkTo(
      herd,
      DEER.fleeReach,
      (x, z) => this.walkable(x, z, herd.region),
      (x, z) => -Math.hypot(x - homeX, z - homeZ),
    );
  }

  private updateThirst(
    herd: DeerHerd,
    alive: readonly Deer[],
    delta: number,
  ): void {
    herd.drinkTimer -= delta;
    if (herd.drinkTimer > 0) return;
    herd.drinkTimer = DEER.drink.retry;
    const bank = this.walkTo(
      herd,
      DEER.drink.reach,
      (x, z) => this.water.canDrinkFrom(x, z, herd.region),
      (...[, , travelled]) => -travelled,
    );
    if (!bank) return;
    herd.drinkTimer = rollRange(DEER.drink.every) + DEER.drink.stay;
    herd.driftTimer = DEER.drink.stay;
    const spots = this.water.findSpots(bank, herd.region, alive.length);
    for (const animal of alive) {
      if (Math.random() > DEER.drink.share) continue;
      animal.drink = spots.pop() ?? null;
      animal.wantsRest = false;
    }
  }

  private reachWater(animal: Deer): boolean {
    const { drink } = animal;
    if (!drink) return false;
    const x = drink.isLinedUp ? drink.x : drink.fromX;
    const z = drink.isLinedUp ? drink.z : drink.fromZ;
    if (Math.hypot(x - animal.x, z - animal.z) > DEER.drink.arrive)
      return false;
    if (!drink.isLinedUp) {
      drink.isLinedUp = true;
      return false;
    }
    animal.drink = null;
    animal.sips = Math.floor(rollRange(DEER.drink.sips));
    this.settleHere(animal);
    this.startGrazing(animal);
    return true;
  }

  private clearOfBorder(
    x: number,
    z: number,
    region: number,
    margin: number,
  ): boolean {
    if (this.navGrid.regionAt(x, z) !== region) return false;
    return this.regions.borderDistance(x, z) > margin;
  }

  private static middle(
    herd: DeerHerd,
    alive: readonly Deer[],
  ): [number, number] {
    if (alive.length === 0) return [herd.x, herd.z];
    let sumX = 0;
    let sumZ = 0;
    for (const animal of alive) {
      sumX += animal.x;
      sumZ += animal.z;
    }
    return [sumX / alive.length, sumZ / alive.length];
  }

  private findSpot(
    herd: DeerHerd,
    aroundX: number,
    aroundZ: number,
    radius: number,
  ): [number, number] | null {
    for (let i = 0; i < DeerBehaviour.SPOT_TRIES; i++) {
      const angle = Math.random() * DeerBehaviour.FULL_TURN;
      const distance = Math.sqrt(Math.random()) * radius;
      const x = aroundX + Math.cos(angle) * distance;
      const z = aroundZ + Math.sin(angle) * distance;
      if (
        this.walkable(x, z, herd.region) &&
        this.isPathOpen(herd.x, herd.z, x, z, herd.region)
      )
        return [x, z];
    }
    return null;
  }

  private isPathOpen(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    region: number,
  ): boolean {
    return DeerBehaviour.PATH_CHECKS.every((share) =>
      this.passable(
        fromX + (toX - fromX) * share,
        fromZ + (toZ - fromZ) * share,
        region,
      ),
    );
  }

  private place(animal: Deer): [number, number] {
    const { drink } = animal;
    if (drink)
      return drink.isLinedUp ? [drink.x, drink.z] : [drink.fromX, drink.fromZ];
    const anchor = DeerBehaviour.anchor(animal);
    return [
      anchor.x + Math.sin(animal.slotAngle) * animal.slotDistance,
      anchor.z + Math.cos(animal.slotAngle) * animal.slotDistance,
    ];
  }

  private settleHere(animal: Deer): void {
    this.claim(animal, animal.x, animal.z);
  }

  private claim(animal: Deer, x: number, z: number): void {
    const anchor = DeerBehaviour.anchor(animal);
    animal.slotAngle = Math.atan2(x - anchor.x, z - anchor.z);
    animal.slotDistance = Math.hypot(x - anchor.x, z - anchor.z);
    animal.slotTimer = rollRange(DEER.slotTime);
  }

  private isCrowded(animal: Deer, x: number, z: number): boolean {
    return animal.herd.members.some(
      (other) =>
        other !== animal &&
        DeerBehaviour.isAlive(other) &&
        Math.hypot(other.x - x, other.z - z) <
          (DEER.separation * (other.scale + animal.scale)) / 2,
    );
  }

  private steerClear(animal: Deer, wantedYaw: number): number {
    const { reach, time, most } = DEER.clear;
    let yaw = wantedYaw;
    for (const other of animal.herd.members) {
      if (other === animal || !DeerBehaviour.isAlive(other)) continue;
      const toX = other.x - animal.x;
      const toZ = other.z - animal.z;
      const near =
        (reach * (other.scale + animal.scale)) / 2 + animal.speed * time;
      const distance = Math.hypot(toX, toZ);
      if (distance >= near) continue;
      const side = shortestAngle(wantedYaw, Math.atan2(toX, toZ));
      if (Math.abs(side) > DeerBehaviour.QUARTER_TURN) continue;
      yaw -= (side < 0 ? -1 : 1) * most * (1 - distance / near);
    }
    return yaw;
  }

  private distanceToPlace(animal: Deer): number {
    const [x, z] = this.place(animal);
    return Math.hypot(x - animal.x, z - animal.z);
  }

  private move(
    animal: Deer,
    delta: number,
    wantedYaw: number,
    targetSpeed: number,
  ): void {
    const { gait } = DEER;
    const isStopped = animal.speed <= gait.standing;
    if (targetSpeed === 0 && isStopped) {
      this.stand(animal, wantedYaw);
      return;
    }
    animal.look = 0;
    const isFleeing = animal.clock.state === DEER_STATE.flee;
    const goal =
      targetSpeed > 0 ? this.openHeading(animal, wantedYaw) : animal.yaw;
    if (goal === null) {
      this.stopBlocked(animal);
      return;
    }
    const offset = shortestAngle(animal.yaw, goal);
    if (
      isStopped &&
      !(isFleeing && animal.hasTurned) &&
      Math.abs(offset) > gait.turnFirst
    ) {
      this.startPivot(animal, offset, isFleeing ? gait.whirl : 1);
      animal.hasTurned = true;
      return;
    }
    const isRunning = isFleeing || animal.speed > gait.runFrom;
    const { speedUp, slowDown, turnScale } = gait;
    const easing = 1 - gait.turnBrake * Math.min(1, Math.abs(offset) / Math.PI);
    const reach = Math.max(
      DeerBehaviour.LOOK_NEAR,
      animal.speed * DeerBehaviour.LOOK_AHEAD_TIME,
    );
    const isFacingOpen =
      this.isClear(animal, animal.yaw, reach, animal.herd.region) &&
      this.roomAhead(animal, animal.yaw, DeerBehaviour.STONE_BRAKE) >=
        DeerBehaviour.STONE_BRAKE;
    const wanted =
      targetSpeed * easing * (isFacingOpen ? 1 : DeerBehaviour.CORNER_SHARE);
    const change = wanted > animal.speed ? speedUp : slowDown;
    const most = (isRunning ? change.run : change.walk) * delta;
    animal.speed += THREE.MathUtils.clamp(wanted - animal.speed, -most, most);
    const heading = smoothHeading(animal, goal, delta, DEER.turn.headingSmooth);
    turnToward(
      animal,
      heading,
      delta,
      DEER.turn,
      isRunning ? turnScale.run : turnScale.walk,
    );
    this.stepForward(animal, delta);
  }

  private stand(animal: Deer, wantedYaw: number): void {
    animal.speed = 0;
    animal.travel = 0;
    animal.yawVelocity = 0;
    animal.headingX = Number.NaN;
    const offset = shortestAngle(animal.yaw, wantedYaw);
    animal.look = offset;
    if (Math.abs(offset) <= DEER.pivotMin) return;
    animal.look = 0;
    this.startPivot(animal, offset, 1);
  }

  private stepForward(animal: Deer, delta: number): void {
    let step = animal.speed * delta;
    if (animal.hits > 0) {
      animal.limpPhase +=
        (step / (DEER.limp.stride * animal.scale)) * DeerBehaviour.FULL_TURN;
      step *= 1 - DEER.limp.depth * Math.max(0, Math.sin(animal.limpPhase));
      animal.dripDistance += step;
    }
    const spot = this.nextSpot(animal, step);
    if (!spot) {
      animal.speed = 0;
      animal.travel = 0;
      animal.hasTurned = false;
      return;
    }
    const { x, z } = spot;
    animal.x = x;
    animal.z = z;
    animal.travel = delta > 0 ? step / delta : 0;
    animal.y = this.heightField.getHeight(x, z);
  }

  private nextSpot(animal: Deer, step: number): DeerPoint | null {
    const { region } = animal.herd;
    for (const turn of DeerBehaviour.SLIDES) {
      const yaw = animal.yaw + turn;
      const spot = DeerBehaviour.spotAhead(animal, yaw, step);
      if (this.isStoneInWay(animal, spot.x, spot.z)) continue;
      if (
        this.passable(spot.x, spot.z, region) ||
        this.isClear(animal, yaw, DeerBehaviour.LOOK_NEAR, region)
      )
        return spot;
    }
    return null;
  }

  private stopBlocked(animal: Deer): void {
    const { herd } = animal;
    animal.speed = 0;
    animal.travel = 0;
    animal.yawVelocity = 0;
    herd.fleeTimer = Math.min(herd.fleeTimer, DeerBehaviour.BLOCKED_REPICK);
    if (animal.clock.state !== DEER_STATE.walk) return;
    animal.drink = null;
    this.settleHere(animal);
    this.startGrazing(animal);
  }

  private openHeading(animal: Deer, wantedYaw: number): number | null {
    const ahead = Math.max(
      DeerBehaviour.LOOK_AHEAD,
      animal.speed * DeerBehaviour.LOOK_AHEAD_TIME,
    );
    const { region } = animal.herd;
    let best: number | null = null;
    let mostRoom = 0;
    for (const turn of DeerBehaviour.DETOURS) {
      const yaw = wantedYaw + turn;
      if (
        !this.isClear(animal, yaw, DeerBehaviour.LOOK_NEAR, region) ||
        !this.isClear(animal, yaw, ahead, region)
      )
        continue;
      const room = this.roomAhead(animal, yaw, ahead);
      if (room >= ahead) return yaw;
      if (room <= mostRoom) continue;
      best = yaw;
      mostRoom = room;
    }
    return best;
  }

  private isClear(
    from: DeerPoint,
    yaw: number,
    ahead: number,
    region: number,
  ): boolean {
    const { x, z } = DeerBehaviour.spotAhead(from, yaw, ahead);
    return this.passable(x, z, region);
  }

  private roomAhead(from: DeerPoint, yaw: number, most: number): number {
    const { STONE_STEP } = DeerBehaviour;
    for (let room = 0; room < most; room += STONE_STEP) {
      const { x, z } = DeerBehaviour.spotAhead(
        from,
        yaw,
        Math.min(most, room + STONE_STEP),
      );
      if (this.isStoneInWay(from, x, z)) return room;
    }
    return most;
  }

  private isInStone(x: number, z: number): boolean {
    return this.navGrid.overlap(x, z) > 0 || this.navGrid.isInProp(x, z);
  }

  private isStoneInWay(from: DeerPoint, x: number, z: number): boolean {
    const { navGrid } = this;
    const depth = navGrid.overlap(x, z);
    if (depth > 0 && depth >= navGrid.overlap(from.x, from.z)) return true;
    return navGrid.isInProp(x, z) && !navGrid.isInProp(from.x, from.z);
  }

  private startPivot(animal: Deer, offset: number, haste: number): void {
    const by = THREE.MathUtils.clamp(
      offset,
      -DeerBehaviour.QUARTER_TURN,
      DeerBehaviour.QUARTER_TURN,
    );
    const name: DeerClipName = by > 0 ? 'turnLeft' : 'turnRight';
    const { duration } = animal.breed.clips[name];
    animal.pivotFrom = animal.yaw;
    animal.pivotBy = by;
    animal.pivotTime = 0;
    animal.pivotDuration =
      (duration *
        Math.max(
          DeerBehaviour.MIN_PIVOT_SHARE,
          Math.abs(by) / DeerBehaviour.QUARTER_TURN,
        )) /
      haste;
    animal.pivotState = animal.clock.state;
    animal.speed = 0;
    this.play(animal, name, {
      rate: duration / animal.pivotDuration,
      isOnce: true,
    });
  }

  private stepPivot(animal: Deer, delta: number): void {
    animal.pivotTime += delta;
    const share = Math.min(1, animal.pivotTime / animal.pivotDuration);
    animal.yaw =
      animal.pivotFrom +
      animal.pivotBy * THREE.MathUtils.smoothstep(share, 0, 1);
    if (share < 1) return;
    animal.pivotDuration = 0;
    const { state } = animal.clock;
    if (state === DEER_STATE.graze || state === DEER_STATE.alert)
      this.play(animal, 'idle');
  }

  private matchGait(animal: Deer, delta: number, targetSpeed: number): void {
    const { gait } = DEER;
    if (animal.pivotDuration > 0) {
      animal.leapTime = 0;
      return;
    }
    if (animal.leapTime > 0) {
      animal.leapTime -= delta;
      if (animal.leapTime > 0) return;
    }
    const last = DeerBehaviour.GAITS.find(
      (name) => animal.current === animal.actions[name],
    );
    if (targetSpeed === 0 && animal.speed <= gait.standing) {
      if (last) this.play(animal, 'idle');
      return;
    }
    if (animal.speed > gait.runFrom) animal.hasTurned = false;
    const name = DeerBehaviour.pickGait(animal, targetSpeed);
    const natural = animal.breed.size.speeds[name] * animal.scale;
    const rate = Math.max(gait.minRate, animal.travel / natural);
    if (name === 'sprint' && this.wantsLeap(animal, delta)) {
      const from = animal.actions.sprint.time;
      const { fade, every } = DEER.leap;
      this.play(animal, 'leap', { rate, isOnce: true, from, fade });
      animal.leapTime = (animal.breed.clips.leap.duration - from) / rate;
      animal.leapWait = rollRange(every);
      return;
    }
    if (last === 'leap') {
      this.play(animal, name, { rate, fade: DEER.leap.fade });
      return;
    }
    const { clips } = animal.breed;
    const stride = last ? animal.actions[last].time / clips[last].duration : 0;
    this.play(animal, name, {
      rate,
      from: stride * clips[name].duration,
      fade: gait.fade,
    });
  }

  private wantsLeap(animal: Deer, delta: number): boolean {
    const { sprint } = animal.actions;
    if (animal.current !== sprint || animal.hits > 0) return false;
    animal.leapWait -= delta;
    const { maxTurn, phase } = DEER.leap;
    return (
      animal.leapWait <= 0 &&
      Math.abs(animal.yawVelocity) < maxTurn &&
      sprint.time < sprint.getClip().duration * phase
    );
  }

  private slope(x: number, z: number): number {
    const step = DeerBehaviour.SLOPE_STEP;
    const { heightField } = this;
    const alongX =
      heightField.getHeight(x + step, z) - heightField.getHeight(x - step, z);
    const alongZ =
      heightField.getHeight(x, z + step) - heightField.getHeight(x, z - step);
    return Math.hypot(alongX, alongZ) / (2 * step);
  }

  private pickSlot(animal: Deer): void {
    const { chance, fan, length } = DEER.grazeStep;
    const { min, range } = DeerBehaviour.spacing(animal);
    if (Math.random() < chance) {
      const yaw = animal.yaw + (Math.random() * 2 - 1) * fan;
      const step = rollRange(length) * animal.scale;
      const x = animal.x + Math.sin(yaw) * step;
      const z = animal.z + Math.cos(yaw) * step;
      const anchor = DeerBehaviour.anchor(animal);
      if (
        Math.hypot(x - anchor.x, z - anchor.z) < min + range &&
        this.walkable(x, z, animal.herd.region)
      ) {
        this.claim(animal, x, z);
        return;
      }
    }
    DeerBehaviour.scatter(animal);
  }

  private static spotAhead(
    { x, z }: DeerPoint,
    yaw: number,
    ahead: number,
  ): DeerPoint {
    return { x: x + Math.sin(yaw) * ahead, z: z + Math.cos(yaw) * ahead };
  }

  private static scatter(animal: Deer): void {
    animal.slotAngle = Math.random() * DeerBehaviour.FULL_TURN;
    animal.slotDistance = rollRange(DeerBehaviour.spacing(animal));
    animal.slotTimer = rollRange(DEER.slotTime);
  }

  private static spacing({ role }: Deer): TimeRange {
    if (role === DEER_ROLE.stag) return DEER.spacing.stag;
    return role === DEER_ROLE.fawn ? DEER.spacing.fawn : DEER.spacing.doe;
  }

  private static anchor(animal: Deer): { x: number; z: number } {
    const { mother } = animal;
    return mother && DeerBehaviour.isAlive(mother) ? mother : animal.herd;
  }

  private static pickGait(animal: Deer, targetSpeed: number): DeerGait {
    const { walk, trot, sprint } = animal.breed.size.speeds;
    const bolting =
      animal.clock.state === DEER_STATE.flee && targetSpeed > animal.speed;
    const pace = (bolting ? targetSpeed : animal.speed) / animal.scale;
    if (pace > Math.sqrt(trot * sprint)) return 'sprint';
    return pace > Math.sqrt(walk * trot) ? 'trot' : 'walk';
  }

  private static isHeadDown(animal: Deer): boolean {
    const { current, actions } = animal;
    const { graze, alert } = DEER.headDown;
    if (!current) return false;
    if (current === actions.graze)
      return current.time > graze.from && current.time < graze.to;
    return current === actions.alert && current.time < alert.to;
  }

  private static isAlive(animal: Deer): boolean {
    return animal.clock.state <= DEER_STATE.flee;
  }
}
