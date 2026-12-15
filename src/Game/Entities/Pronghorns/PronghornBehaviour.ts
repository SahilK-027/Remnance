import * as THREE from 'three';
import {
  PRONGHORN_ROLE,
  PRONGHORN_STATE,
  PRONGHORNS,
  REST_PHASE,
} from '../../../Config/pronghorns';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type {
  Pronghorn,
  PronghornClipName,
  PronghornClips,
  PronghornHerd,
} from '../../../Types/pronghorns';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { smoothHeading, turnToward } from '../../Sim/Movement/turning';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type Regions from '../../Sim/Regions/Regions';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';

export default class PronghornBehaviour {
  private static readonly FULL_TURN = Math.PI * 2;
  private static readonly WEAVE_MAIN = 0.65; // share of the swing in the main wave, the rest in a slower one so it never repeats
  private static readonly WEAVE_SLOW = 0.43; // rate of the slower wave over the main one
  private static readonly WEAVE_OFFSET = 2.1; // rad between neighbouring animals' swings
  private static readonly QUARTER_TURN = Math.PI / 2; // rad the turn clips swing
  private static readonly MIN_PIVOT_SHARE = 0.6; // of the turn clip a short standing turn still takes
  private static readonly SLOPE_STEP = 1; // m each side of a slope sample
  private static readonly SPOT_TRIES = 6;
  private static readonly PATH_CHECKS = [0.25, 0.5, 0.75, 1]; // shares of the way tested for open ground
  private static readonly FLEE_JITTER = 0.2; // rad
  private static readonly FLEE_LEASH_WEIGHT = 0.01; // score lost per m past the leash
  private static readonly FLEE_CLIMB_WEIGHT = 0.05; // score lost per m the flee point sits above the herd
  private static readonly FLEE_REPICK = 20; // s a flee point is kept at most while the herd runs to it
  private static readonly ARRIVED_REPICK = 1.5; // s at the flee point before a new one when Inyo is still close
  private static readonly HERD_ARRIVED = 10; // m from the herd's middle to the flee point that counts as there
  private static readonly PASS_CLEAR = 15; // m a flee path keeps from Inyo
  private static readonly FLEE_MIN_HOLD = 1; // s a flee point is kept before Inyo closing in forces a new one
  private static readonly FLEE_SHORTER = [1, 0.65, 0.4]; // shares of the flee distance tried in turn
  private static readonly FLEE_BACKWARD = 0.6; // score lost per rad past the flee spread
  private static readonly FLEE_ARRIVE = 4; // m from its flee place that counts as there
  private static readonly FAWN_FLEE_SHARE = 0.92; // of the flee speed a fawn keeps
  private static readonly LOOKOUT_ALERT_SHARE = 0.5; // of the alert time the lookout waits
  private static readonly PRESSED_SHARE = 0.8; // of the fear distance that turns moving off into bolting
  private static readonly SPEED_UP = 6; // m/s²
  private static readonly SLOW_DOWN = 5; // m/s²
  private static readonly HARD_TURN = 1.4; // rad off the heading that brakes
  private static readonly HARD_TURN_BRAKE = 0.94; // speed kept per frame in a hard turn
  private static readonly MIN_SPEED = 0.02; // m/s
  private static readonly LOOK_AHEAD = 1.5; // m checked ahead of each step
  private static readonly SLIDE_TURNS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5]; // rad off the heading tried when the way ahead is blocked
  private static readonly BLOCKED_REPICK = 0.5; // s at most before a blocked herd picks a new flee point
  private static readonly MIN_RATE = 0.4; // slowest playback of a moving clip
  private static readonly WATER_GUARD = 0.5; // of minAboveWater, the per-frame water check

  private readonly heightField: HeightField;
  private readonly navGrid: NavGrid;
  private readonly regions: Regions;
  private readonly clips: PronghornClips;
  private readonly landRadius: number; // m from the island centre a pronghorn stays inside
  private readonly alive: Pronghorn[]; // reused each herd update, the herd's living members

  public constructor(
    heightField: HeightField,
    navGrid: NavGrid,
    regions: Regions,
    clips: PronghornClips,
  ) {
    this.heightField = heightField;
    this.navGrid = navGrid;
    this.regions = regions;
    this.clips = clips;
    this.alive = [];
    this.landRadius =
      TERRAIN.islandRadius - TERRAIN.beachWidth - PRONGHORNS.coastMargin;
  }

  public updateHerd(
    herd: PronghornHerd,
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
      if (!PronghornBehaviour.isAlive(animal)) continue;
      alive.push(animal);
      nearest = Math.min(
        nearest,
        Math.hypot(animal.x - threatX, animal.z - threatZ),
      );
    }
    if (alive.length === 0) return;
    this.updateLookout(herd, alive, delta);
    if (herd.isFleeing) {
      const pressed = nearest < fearRadius * PronghornBehaviour.PRESSED_SHARE;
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
        PronghornBehaviour.isAlive(lookout) &&
        Math.hypot(lookout.x - threatX, lookout.z - threatZ) <
          fearRadius * PRONGHORNS.lookoutReach);
    if (noticed) {
      this.startAlarm(herd, threatX, threatZ, false, isPanicking);
      return;
    }
    herd.isWatching = nearest < fearRadius * PRONGHORNS.watchShare;
    if (herd.isWatching) return;
    this.updateDrift(herd, delta);
    this.updateRest(herd, alive, delta, isNight);
  }

  public startAlarm(
    herd: PronghornHerd,
    threatX: number,
    threatZ: number,
    isStartled: boolean,
    isPanicking = isStartled,
  ): void {
    herd.isPanicked ||= isPanicking;
    herd.isWatching = false;
    if (!herd.isFleeing) {
      herd.isFleeing = true;
      herd.isResting = false;
      herd.calmTimer = 0;
      this.pickFleePoint(herd, threatX, threatZ);
    }
    for (const animal of herd.members) {
      if (!PronghornBehaviour.isAlive(animal)) continue;
      const { state } = animal.clock;
      if (state === PRONGHORN_STATE.flee) continue;
      if (isStartled) {
        this.startFleeing(animal);
        continue;
      }
      if (state === PRONGHORN_STATE.alert) continue;
      enterState(animal.clock, PRONGHORN_STATE.alert);
      animal.wantsRest = false;
      animal.timer = rollRange(PRONGHORNS.alertTime);
      animal.react = rollRange(PRONGHORNS.react.alarm);
      if (animal === herd.lookout) {
        animal.timer *= PronghornBehaviour.LOOKOUT_ALERT_SHARE;
        animal.react = 0;
      }
      if (state === PRONGHORN_STATE.rest) animal.react = 0;
    }
  }

  public update(
    animal: Pronghorn,
    delta: number,
    threatX: number,
    threatZ: number,
  ): void {
    const { herd } = animal;
    let targetSpeed = 0;
    let wantedYaw = animal.yaw;
    let turnScale = 1;
    if (animal.pivotDuration > 0) {
      if (animal.clock.state === animal.pivotState) {
        this.stepPivot(animal, delta);
        return;
      }
      animal.pivotDuration = 0;
    }
    animal.slotTimer -= delta;
    if (animal.slotTimer <= 0) PronghornBehaviour.pickSlot(animal);

    switch (animal.clock.state) {
      case PRONGHORN_STATE.graze: {
        if (herd.isWatching && animal.react <= 0) {
          if (this.stares(animal, delta)) {
            wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
            if (animal.current !== animal.actions.idle) {
              this.play(animal, 'idle', 1);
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
        }
        if (animal.wantsRest && animal.react <= 0) {
          this.lieDown(animal);
          break;
        }
        animal.timer -= delta;
        const distance = this.distanceToPlace(animal);
        if (distance > PRONGHORNS.arrive * 2 && !herd.isResting) {
          enterState(animal.clock, PRONGHORN_STATE.walk);
        } else if (animal.timer <= 0) {
          this.chooseGrazeClip(animal);
        }
        break;
      }
      case PRONGHORN_STATE.walk: {
        const [placeX, placeZ] = this.place(animal);
        const toX = placeX - animal.x;
        const toZ = placeZ - animal.z;
        const distance = Math.hypot(toX, toZ);
        if (distance < PRONGHORNS.arrive) {
          this.startGrazing(animal);
          break;
        }
        wantedYaw = Math.atan2(toX, toZ);
        targetSpeed =
          distance > PRONGHORNS.trotGap
            ? PRONGHORNS.trotSpeed
            : PRONGHORNS.walkSpeed;
        break;
      }
      case PRONGHORN_STATE.rest:
        this.stepRest(animal, delta);
        break;
      case PRONGHORN_STATE.alert:
        if (animal.react > 0) {
          animal.react -= delta;
          break;
        }
        if (animal.current !== animal.actions.idle)
          this.play(animal, 'idle', 1);
        wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
        animal.timer -= delta;
        if (animal.timer <= 0) this.startFleeing(animal);
        break;
      case PRONGHORN_STATE.flee: {
        const placeX =
          herd.fleeX + Math.sin(animal.slotAngle) * animal.slotDistance;
        const placeZ =
          herd.fleeZ + Math.cos(animal.slotAngle) * animal.slotDistance;
        const toX = placeX - animal.x;
        const toZ = placeZ - animal.z;
        turnScale = PRONGHORNS.fleeTurnScale;
        if (toX * toX + toZ * toZ < PronghornBehaviour.FLEE_ARRIVE ** 2) {
          wantedYaw = Math.atan2(threatX - animal.x, threatZ - animal.z);
          break;
        }
        const { fleeWeave } = PRONGHORNS;
        animal.weavePhase += delta * fleeWeave.rate;
        wantedYaw =
          Math.atan2(toX, toZ) +
          fleeWeave.angle *
            (animal.hits > 0 ? fleeWeave.wounded : 1) *
            (Math.sin(
              animal.weavePhase +
                animal.index * PronghornBehaviour.WEAVE_OFFSET,
            ) *
              PronghornBehaviour.WEAVE_MAIN +
              Math.sin(
                animal.weavePhase * PronghornBehaviour.WEAVE_SLOW +
                  animal.index,
              ) *
                (1 - PronghornBehaviour.WEAVE_MAIN));
        targetSpeed =
          (herd.isPanicked
            ? PRONGHORNS.fleeSpeed *
              (animal.hits > 0 ? PRONGHORNS.woundedShare : 1)
            : PRONGHORNS.trotAwaySpeed) *
          (animal.role === PRONGHORN_ROLE.fawn
            ? PronghornBehaviour.FAWN_FLEE_SHARE
            : 1);
        break;
      }
      case PRONGHORN_STATE.dying:
      case PRONGHORN_STATE.dead:
      case PRONGHORN_STATE.gone:
        return;
    }

    this.move(animal, delta, wantedYaw, targetSpeed, turnScale);
    this.matchGait(animal);
  }

  public walkable(x: number, z: number, region: number): boolean {
    const { heightField } = this;
    if (x * x + z * z > this.landRadius * this.landRadius) return false;
    if (heightField.getHeight(x, z) < WATER.level + PRONGHORNS.minAboveWater) {
      return false;
    }
    if (this.slope(x, z) > PRONGHORNS.maxSlope) return false;
    return this.clearOfBorder(x, z, region, PRONGHORNS.borderMargin);
  }

  public passable(x: number, z: number, region: number): boolean {
    if (x * x + z * z > this.landRadius * this.landRadius) return false;
    const ground = this.heightField.getHeight(x, z);
    if (
      ground <
      WATER.level + PRONGHORNS.minAboveWater * PronghornBehaviour.WATER_GUARD
    ) {
      return false;
    }
    if (this.slope(x, z) > PRONGHORNS.cliffSlope) return false;
    return this.clearOfBorder(x, z, region, PRONGHORNS.stepBorderMargin);
  }

  public startGrazing(animal: Pronghorn): void {
    enterState(animal.clock, PRONGHORN_STATE.graze);
    this.chooseGrazeClip(animal);
  }

  public settle(herd: PronghornHerd): void {
    herd.isFleeing = false;
    herd.isPanicked = false;
    herd.calmTimer = 0;
    herd.x = herd.fleeX;
    herd.z = herd.fleeZ;
    herd.driftX = herd.x;
    herd.driftZ = herd.z;
    herd.driftTimer = rollRange(PRONGHORNS.drift.time);
    for (const animal of herd.members) {
      if (!PronghornBehaviour.isAlive(animal)) continue;
      enterState(animal.clock, PRONGHORN_STATE.graze);
      animal.timer = rollRange(PRONGHORNS.grazeTime);
      this.play(animal, 'look', 1);
    }
  }

  public play(
    animal: Pronghorn,
    name: PronghornClipName,
    rate: number,
    once = false,
  ): void {
    const action = animal.actions[name];
    action.timeScale = rate;
    if (animal.current === action) return;
    action.reset();
    action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    action.clampWhenFinished = once;
    action.play();
    animal.current?.crossFadeTo(action, PRONGHORNS.crossfade, false);
    animal.current = action;
  }

  private updateLookout(
    herd: PronghornHerd,
    alive: readonly Pronghorn[],
    delta: number,
  ): void {
    herd.lookoutTimer -= delta;
    const current = herd.lookout;
    if (
      herd.lookoutTimer > 0 &&
      current &&
      PronghornBehaviour.isAlive(current)
    ) {
      return;
    }
    const adults = alive.filter(
      (animal) =>
        animal.role !== PRONGHORN_ROLE.fawn &&
        animal.clock.state !== PRONGHORN_STATE.rest,
    );
    const others = adults.filter((animal) => animal !== current);
    const pool = others.length > 0 ? others : adults;
    herd.lookout = pool[Math.floor(Math.random() * pool.length)] ?? null;
    herd.lookoutTimer = rollRange(PRONGHORNS.lookoutTime);
    if (herd.lookout?.clock.state === PRONGHORN_STATE.graze) {
      this.chooseGrazeClip(herd.lookout);
    }
  }

  private updateFlight(
    herd: PronghornHerd,
    alive: readonly Pronghorn[],
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
  ): void {
    const calm = herd.isPanicked
      ? PRONGHORNS.calmRadius.panic
      : PRONGHORNS.calmRadius.calm;
    const allClear = alive.every(
      (animal) =>
        (animal.x - threatX) ** 2 + (animal.z - threatZ) ** 2 > calm * calm,
    );
    if (allClear) {
      herd.calmTimer += delta;
      if (herd.calmTimer > PRONGHORNS.calmDelay) this.settle(herd);
      return;
    }
    herd.calmTimer = 0;
    herd.fleeTimer -= delta;
    const [middleX, middleZ] = PronghornBehaviour.middle(herd, alive);
    const arrived =
      Math.hypot(middleX - herd.fleeX, middleZ - herd.fleeZ) <
      PronghornBehaviour.HERD_ARRIVED;
    if (arrived) {
      herd.isPanicked = false;
      herd.fleeTimer = Math.min(
        herd.fleeTimer,
        PronghornBehaviour.ARRIVED_REPICK,
      );
    }
    const cornered =
      herd.fleeTimer <
        PronghornBehaviour.FLEE_REPICK - PronghornBehaviour.FLEE_MIN_HOLD &&
      alive.some(
        (animal) =>
          (animal.x - threatX) ** 2 + (animal.z - threatZ) ** 2 <
          fearRadius * fearRadius,
      );
    if (herd.fleeTimer <= 0 || cornered) {
      this.pickFleePoint(herd, threatX, threatZ);
    }
  }

  private updateDrift(herd: PronghornHerd, delta: number): void {
    herd.driftTimer -= delta;
    if (herd.driftTimer <= 0) {
      herd.driftTimer = rollRange(PRONGHORNS.drift.time);
      const spot = this.findSpot(
        herd,
        herd.homeX,
        herd.homeZ,
        PRONGHORNS.roamRadius,
      );
      if (spot) [herd.driftX, herd.driftZ] = spot;
    }
    const toX = herd.driftX - herd.x;
    const toZ = herd.driftZ - herd.z;
    const distance = Math.hypot(toX, toZ);
    if (distance < 0.01) return;
    const step = Math.min(distance, PRONGHORNS.drift.speed * delta);
    const nextX = herd.x + (toX / distance) * step;
    const nextZ = herd.z + (toZ / distance) * step;
    if (!this.passable(nextX, nextZ, herd.region)) {
      herd.driftTimer = 0;
      return;
    }
    herd.x = nextX;
    herd.z = nextZ;
  }

  private updateRest(
    herd: PronghornHerd,
    alive: readonly Pronghorn[],
    delta: number,
    isNight: boolean,
  ): void {
    if (isNight) {
      if (!herd.isResting) this.beginRest(herd, alive, PRONGHORNS.night.share);
      herd.restTimer = rollRange(PRONGHORNS.night.wake);
      return;
    }
    herd.restTimer -= delta;
    if (herd.restTimer > 0) return;
    if (herd.isResting) {
      herd.isResting = false;
      herd.restTimer = rollRange(PRONGHORNS.rest.every);
      for (const animal of alive) {
        animal.wantsRest = false;
        if (animal.clock.state === PRONGHORN_STATE.rest) {
          animal.react = rollRange(PRONGHORNS.react.rest);
        }
      }
      return;
    }
    this.beginRest(herd, alive, PRONGHORNS.rest.share);
    herd.restTimer = rollRange(PRONGHORNS.rest.length);
  }

  private beginRest(
    herd: PronghornHerd,
    alive: readonly Pronghorn[],
    share: number,
  ): void {
    herd.isResting = true;
    for (const animal of alive) {
      if (
        animal === herd.lookout ||
        animal.clock.state > PRONGHORN_STATE.walk ||
        Math.random() > share
      ) {
        continue;
      }
      animal.wantsRest = true;
      animal.react = rollRange(PRONGHORNS.react.rest);
    }
  }

  private lieDown(animal: Pronghorn): void {
    animal.wantsRest = false;
    enterState(animal.clock, PRONGHORN_STATE.rest);
    animal.restPhase = REST_PHASE.down;
    animal.timer = this.clips.lieDown.clip.duration;
    this.play(animal, 'lieDown', 1, true);
  }

  private stares(animal: Pronghorn, delta: number): boolean {
    if (animal === animal.herd.lookout) return true;
    if (animal.glance > 0) {
      animal.glance -= delta;
      if (animal.glance > 0) return true;
      animal.glance = -rollRange(PRONGHORNS.glance.away);
      this.chooseGrazeClip(animal);
      return false;
    }
    animal.glance += delta;
    if (animal.glance < 0) return false;
    animal.glance = rollRange(PRONGHORNS.glance.stare);
    return true;
  }

  private watchReact(animal: Pronghorn): number {
    return animal === animal.herd.lookout
      ? 0
      : rollRange(PRONGHORNS.react.watch);
  }

  private stepRest(animal: Pronghorn, delta: number): void {
    if (animal.restPhase === REST_PHASE.lying) {
      if (animal.herd.isResting) return;
      animal.react -= delta;
      if (animal.react > 0) return;
      animal.restPhase = REST_PHASE.up;
      animal.timer = this.clips.standUp.clip.duration;
      this.play(animal, 'standUp', 1, true);
      return;
    }
    animal.timer -= delta;
    if (animal.timer > 0) return;
    if (animal.restPhase === REST_PHASE.up) {
      this.startGrazing(animal);
      return;
    }
    animal.restPhase = REST_PHASE.lying;
    animal.timer = Infinity;
    this.play(animal, 'lie', 1);
  }

  private startFleeing(animal: Pronghorn): void {
    enterState(animal.clock, PRONGHORN_STATE.flee);
    animal.timer = 0;
    this.play(animal, 'sprint', 1);
  }

  private chooseGrazeClip(animal: Pronghorn): void {
    animal.timer = rollRange(PRONGHORNS.grazeTime);
    const watching = animal === animal.herd.lookout;
    const looks = watching || Math.random() < PRONGHORNS.lookChance;
    const name: PronghornClipName = looks
      ? Math.random() < 0.5
        ? 'look'
        : 'idle'
      : 'graze';
    this.play(animal, name, 1);
  }

  private pickFleePoint(
    herd: PronghornHerd,
    threatX: number,
    threatZ: number,
  ): void {
    const alive = herd.members.filter((animal) =>
      PronghornBehaviour.isAlive(animal),
    );
    const [centreX, centreZ] = PronghornBehaviour.middle(herd, alive);
    const awayYaw = Math.atan2(centreX - threatX, centreZ - threatZ);
    const count = PRONGHORNS.fleeHeadings * 2;
    const startHeight = this.heightField.getHeight(centreX, centreZ);
    let best = -Infinity;
    herd.fleeX = herd.homeX;
    herd.fleeZ = herd.homeZ;
    herd.fleeTimer = PronghornBehaviour.FLEE_REPICK;
    for (const share of PronghornBehaviour.FLEE_SHORTER) {
      const distance =
        (herd.isPanicked
          ? PRONGHORNS.fleeDistance.panic
          : PRONGHORNS.fleeDistance.calm) * share;
      for (let i = 0; i < count; i++) {
        const offset =
          (i / count - 0.5) * PronghornBehaviour.FULL_TURN +
          (Math.random() - 0.5) * PronghornBehaviour.FLEE_JITTER;
        const dirX = Math.sin(awayYaw + offset);
        const dirZ = Math.cos(awayYaw + offset);
        const x = centreX + dirX * distance;
        const z = centreZ + dirZ * distance;
        if (!this.isPathOpen(centreX, centreZ, x, z, herd.region)) continue;
        if (!this.walkable(x, z, herd.region)) continue;
        const along = THREE.MathUtils.clamp(
          (threatX - centreX) * dirX + (threatZ - centreZ) * dirZ,
          0,
          distance,
        );
        const pass = Math.hypot(
          centreX + dirX * along - threatX,
          centreZ + dirZ * along - threatZ,
        );
        const startGap = Math.hypot(centreX - threatX, centreZ - threatZ);
        if (pass < Math.min(PronghornBehaviour.PASS_CLEAR, startGap)) continue;
        const homeDistance = Math.hypot(x - herd.homeX, z - herd.homeZ);
        const score =
          Math.cos(offset) -
          Math.max(0, Math.abs(offset) - PRONGHORNS.fleeSpread) *
            PronghornBehaviour.FLEE_BACKWARD -
          Math.max(0, homeDistance - PRONGHORNS.leashRadius) *
            PronghornBehaviour.FLEE_LEASH_WEIGHT -
          Math.max(0, this.heightField.getHeight(x, z) - startHeight) *
            PronghornBehaviour.FLEE_CLIMB_WEIGHT;
        if (score <= best) continue;
        best = score;
        herd.fleeX = x;
        herd.fleeZ = z;
      }
      if (best > -Infinity) return;
    }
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
    herd: PronghornHerd,
    alive: readonly Pronghorn[],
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
    herd: PronghornHerd,
    aroundX: number,
    aroundZ: number,
    radius: number,
  ): [number, number] | null {
    for (let i = 0; i < PronghornBehaviour.SPOT_TRIES; i++) {
      const angle = Math.random() * PronghornBehaviour.FULL_TURN;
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
    return PronghornBehaviour.PATH_CHECKS.every((share) =>
      this.passable(
        fromX + (toX - fromX) * share,
        fromZ + (toZ - fromZ) * share,
        region,
      ),
    );
  }

  private place(animal: Pronghorn): [number, number] {
    const anchor = PronghornBehaviour.anchor(animal);
    return [
      anchor.x + Math.sin(animal.slotAngle) * animal.slotDistance,
      anchor.z + Math.cos(animal.slotAngle) * animal.slotDistance,
    ];
  }

  private settleHere(animal: Pronghorn): void {
    const anchor = PronghornBehaviour.anchor(animal);
    animal.slotAngle = Math.atan2(animal.x - anchor.x, animal.z - anchor.z);
    animal.slotDistance = Math.hypot(animal.x - anchor.x, animal.z - anchor.z);
    animal.slotTimer = rollRange(PRONGHORNS.slotTime);
  }

  private distanceToPlace(animal: Pronghorn): number {
    const [x, z] = this.place(animal);
    return Math.hypot(x - animal.x, z - animal.z);
  }

  private move(
    animal: Pronghorn,
    delta: number,
    wantedYaw: number,
    targetSpeed: number,
    turnScale: number,
  ): void {
    const accel =
      targetSpeed > animal.speed
        ? PronghornBehaviour.SPEED_UP
        : PronghornBehaviour.SLOW_DOWN;
    animal.speed += THREE.MathUtils.clamp(
      targetSpeed - animal.speed,
      -accel * delta,
      accel * delta,
    );
    const isStanding =
      targetSpeed === 0 && animal.speed < PronghornBehaviour.MIN_SPEED * 10;
    if (isStanding) {
      animal.yawVelocity = 0;
      animal.headingX = Number.NaN;
      const offset = shortestAngle(animal.yaw, wantedYaw);
      if (
        Math.abs(offset) > PRONGHORNS.pivotMin &&
        animal.speed < PronghornBehaviour.MIN_SPEED
      ) {
        animal.look = 0;
        this.startPivot(animal, offset);
      } else {
        animal.look = offset;
      }
    } else {
      animal.look = 0;
      const heading = smoothHeading(
        animal,
        wantedYaw,
        delta,
        PRONGHORNS.turn.headingSmooth,
      );
      const offset = turnToward(
        animal,
        heading,
        delta,
        PRONGHORNS.turn,
        turnScale,
      );
      if (Math.abs(offset) > PronghornBehaviour.HARD_TURN) {
        animal.speed *= PronghornBehaviour.HARD_TURN_BRAKE;
      }
    }
    if (animal.speed > PronghornBehaviour.MIN_SPEED) {
      let step = animal.speed * delta;
      if (animal.hits > 0) {
        animal.limpPhase +=
          (step / (PRONGHORNS.limp.stride * animal.scale)) *
          PronghornBehaviour.FULL_TURN;
        step *=
          1 - PRONGHORNS.limp.depth * Math.max(0, Math.sin(animal.limpPhase));
        animal.dripDistance += step;
      }
      const ahead = Math.max(step, PronghornBehaviour.LOOK_AHEAD);
      const region = animal.herd.region;
      const turn = PronghornBehaviour.SLIDE_TURNS.find((slide) => {
        const yaw = animal.yaw + slide;
        return (
          this.passable(
            animal.x + Math.sin(yaw) * ahead,
            animal.z + Math.cos(yaw) * ahead,
            region,
          ) &&
          this.passable(
            animal.x + Math.sin(yaw) * step,
            animal.z + Math.cos(yaw) * step,
            region,
          )
        );
      });
      if (turn === undefined) {
        animal.speed = 0;
        animal.yawVelocity = 0;
        animal.herd.fleeTimer = Math.min(
          animal.herd.fleeTimer,
          PronghornBehaviour.BLOCKED_REPICK,
        );
        if (animal.clock.state === PRONGHORN_STATE.walk) {
          this.settleHere(animal);
          this.startGrazing(animal);
        }
      } else {
        const yaw = animal.yaw + turn;
        animal.x += Math.sin(yaw) * step;
        animal.z += Math.cos(yaw) * step;
        if (turn !== 0) {
          animal.headingX = Math.sin(yaw);
          animal.headingZ = Math.cos(yaw);
        }
      }
    }
    animal.y = this.heightField.getHeight(animal.x, animal.z);
  }

  private startPivot(animal: Pronghorn, offset: number): void {
    const by = THREE.MathUtils.clamp(
      offset,
      -PronghornBehaviour.QUARTER_TURN,
      PronghornBehaviour.QUARTER_TURN,
    );
    const name: PronghornClipName = by > 0 ? 'turnLeft' : 'turnRight';
    const { duration } = this.clips[name].clip;
    animal.pivotFrom = animal.yaw;
    animal.pivotBy = by;
    animal.pivotTime = 0;
    animal.pivotDuration =
      duration *
      Math.max(
        PronghornBehaviour.MIN_PIVOT_SHARE,
        Math.abs(by) / PronghornBehaviour.QUARTER_TURN,
      );
    animal.pivotState = animal.clock.state;
    animal.speed = 0;
    this.play(animal, name, duration / animal.pivotDuration, true);
  }

  private stepPivot(animal: Pronghorn, delta: number): void {
    animal.pivotTime += delta;
    const share = Math.min(1, animal.pivotTime / animal.pivotDuration);
    animal.yaw =
      animal.pivotFrom +
      animal.pivotBy * THREE.MathUtils.smoothstep(share, 0, 1);
    if (share < 1) return;
    animal.pivotDuration = 0;
    this.play(animal, 'idle', 1);
  }

  private matchGait(animal: Pronghorn): void {
    const { state } = animal.clock;
    if (state !== PRONGHORN_STATE.walk && state !== PRONGHORN_STATE.flee) {
      return;
    }
    if (animal.speed < PronghornBehaviour.MIN_SPEED * 10) {
      this.play(animal, state === PRONGHORN_STATE.flee ? 'look' : 'idle', 1);
      return;
    }
    const name: PronghornClipName =
      state === PRONGHORN_STATE.flee &&
      animal.speed > (PRONGHORNS.trotAwaySpeed + PRONGHORNS.fleeSpeed) / 2
        ? 'sprint'
        : animal.speed > (PRONGHORNS.walkSpeed + PRONGHORNS.trotSpeed) / 2
          ? 'trot'
          : 'walk';
    const natural = this.clips[name].speed * animal.scale;
    const rate = Math.max(PronghornBehaviour.MIN_RATE, animal.speed / natural);
    this.play(animal, name, rate);
  }

  private slope(x: number, z: number): number {
    const step = PronghornBehaviour.SLOPE_STEP;
    const { heightField } = this;
    const alongX =
      heightField.getHeight(x + step, z) - heightField.getHeight(x - step, z);
    const alongZ =
      heightField.getHeight(x, z + step) - heightField.getHeight(x, z - step);
    return Math.hypot(alongX, alongZ) / (2 * step);
  }

  private static pickSlot(animal: Pronghorn): void {
    const spacing =
      animal.role === PRONGHORN_ROLE.buck
        ? PRONGHORNS.spacing.buck
        : animal.role === PRONGHORN_ROLE.fawn
          ? PRONGHORNS.spacing.fawn
          : PRONGHORNS.spacing.doe;
    animal.slotAngle = Math.random() * PronghornBehaviour.FULL_TURN;
    animal.slotDistance = rollRange(spacing);
    animal.slotTimer = rollRange(PRONGHORNS.slotTime);
  }

  private static anchor(animal: Pronghorn): { x: number; z: number } {
    const { mother } = animal;
    return mother && PronghornBehaviour.isAlive(mother) ? mother : animal.herd;
  }

  private static isAlive(animal: Pronghorn): boolean {
    return animal.clock.state <= PRONGHORN_STATE.flee;
  }
}
