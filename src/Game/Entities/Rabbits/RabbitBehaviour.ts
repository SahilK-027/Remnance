import type * as THREE from 'three';
import { RABBIT_STATE, RABBITS } from '../../../Config/rabbits';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type {
  Rabbit,
  RabbitEvents,
  RabbitsConfig,
} from '../../../Types/rabbits';
import type EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { capTurn } from '../../Sim/Movement/turning';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type Regions from '../../Sim/Regions/Regions';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';

export default class RabbitBehaviour {
  private static readonly FULL_TURN = Math.PI * 2;
  private static readonly SLOPE_STEP = 1; // m each side of a slope sample
  private static readonly WANDER_TRIES = 6;
  private static readonly WANDER_RETRY = 2; // s before a rabbit with no open spot tries again
  private static readonly SAFE_SPOT = 1.6; // times the fear radius a wander spot keeps from Inyo
  private static readonly ARRIVE = 0.5; // m from a wander spot that counts as there
  private static readonly SPEED_UP = 12; // m/s²
  private static readonly SLOW_DOWN = 8; // m/s²
  private static readonly HARD_TURN = 1.4; // rad off the heading that brakes
  private static readonly HARD_TURN_BRAKE = 0.9; // speed kept per frame in a hard turn
  private static readonly MIN_SPEED = 0.01; // m/s
  private static readonly WATER_GUARD = 0.5; // of minAboveWater, the per-frame water check
  private static readonly BLOCKED_PAUSE = 1; // s a wandering rabbit rests after a blocked step
  private static readonly FLEE_HEADINGS = 13;
  private static readonly FLEE_SPREAD = 2.3; // rad each side of straight away
  private static readonly FLEE_JITTER = 0.25; // rad
  private static readonly FLEE_DISTANCE = { min: 9, range: 5 }; // m to a flee target
  private static readonly FLEE_CHECKS = [0.34, 0.67, 1]; // shares of the way tested for open ground
  private static readonly FLEE_LEASH_WEIGHT = 0.08; // score lost per m past the leash
  private static readonly FLEE_KEEP_WEIGHT = 0.25; // score for keeping the current heading
  private static readonly FLEE_HOLD = 1.6; // s a flee target is kept
  private static readonly FLEE_REACHED = 1; // m from a flee target that counts as there
  private static readonly FLEE_FLANKED = 2; // rad between away and the target that forces a new pick
  private static readonly CORNERED_WAIT = 0.4; // s frozen before trying again when boxed in
  private static readonly FLEE_BASE_SPEED = 0.55; // share of flee speed once the gap opens
  private static readonly FLEE_TURN = 2; // turn rate multiplier while fleeing
  private static readonly CROSSFADE = 0.2; // s between clips

  private readonly events: EventEmitter<RabbitEvents>;
  private readonly heightField: HeightField;
  private readonly navGrid: NavGrid;
  private readonly regions: Regions;
  private readonly config: RabbitsConfig;
  private readonly landRadius: number; // m from the island centre a rabbit stays inside

  public constructor(
    heightField: HeightField,
    navGrid: NavGrid,
    regions: Regions,
    events: EventEmitter<RabbitEvents>,
  ) {
    this.events = events;
    this.heightField = heightField;
    this.navGrid = navGrid;
    this.regions = regions;
    this.config = RABBITS;
    this.landRadius =
      TERRAIN.islandRadius - TERRAIN.beachWidth - RABBITS.coastMargin;
  }

  public update(
    rabbit: Rabbit,
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
  ): void {
    const { config } = this;
    const { group } = rabbit;
    const awayX = rabbit.x - threatX;
    const awayZ = rabbit.z - threatZ;
    const threatSquared = awayX * awayX + awayZ * awayZ;
    const calmSquared = config.calmRadius * config.calmRadius;
    const scared =
      threatSquared < fearRadius * fearRadius ||
      (group.alarm > 0 && threatSquared < calmSquared);

    if (rabbit.clock.state !== RABBIT_STATE.flee && scared) {
      enterState(rabbit.clock, RABBIT_STATE.flee);
      rabbit.timer = 0;
      rabbit.startle = rollRange(config.startle);
      rabbit.fleeTimer = 0;
      rabbit.cornered = 0;
      if (group.alarm <= 0) {
        this.events.emit('fled', {
          x: rabbit.x,
          y: this.heightField.getHeight(rabbit.x, rabbit.z),
          z: rabbit.z,
        });
      }
      group.alarm = config.alarmTime;
      this.play(rabbit, rabbit.idle, 1);
    }

    let targetSpeed = 0;
    let wantedYaw = rabbit.yaw;
    let turnRate = config.turnRate;

    switch (rabbit.clock.state) {
      case RABBIT_STATE.graze:
        this.graze(rabbit, delta, threatX, threatZ, fearRadius);
        break;
      case RABBIT_STATE.wander: {
        const toX = rabbit.targetX - rabbit.x;
        const toZ = rabbit.targetZ - rabbit.z;
        if (
          toX * toX + toZ * toZ <
          RabbitBehaviour.ARRIVE * RabbitBehaviour.ARRIVE
        ) {
          this.startGrazing(rabbit, rollRange(config.grazeTime));
        } else {
          wantedYaw = Math.atan2(toX, toZ);
          targetSpeed = config.wanderSpeed;
        }
        break;
      }
      case RABBIT_STATE.flee: {
        if (threatSquared > calmSquared && group.alarm <= 0) {
          rabbit.timer += delta;
          if (rabbit.timer > config.calmDelay) {
            this.startGrazing(
              rabbit,
              config.grazeTime.min + config.grazeTime.range,
            );
            break;
          }
        } else {
          rabbit.timer = 0;
        }
        if (rabbit.startle > 0) {
          rabbit.startle -= delta;
          wantedYaw = Math.atan2(awayX, awayZ);
          if (rabbit.startle <= 0) {
            this.play(rabbit, rabbit.hop, config.hopRate.flee);
          }
          break;
        }
        const toX = rabbit.targetX - rabbit.x;
        const toZ = rabbit.targetZ - rabbit.z;
        const awayYaw = Math.atan2(awayX, awayZ);
        rabbit.fleeTimer -= delta;
        if (rabbit.cornered > 0) {
          rabbit.cornered -= delta;
        } else if (
          rabbit.fleeTimer <= 0 ||
          toX * toX + toZ * toZ <
            RabbitBehaviour.FLEE_REACHED * RabbitBehaviour.FLEE_REACHED ||
          Math.abs(shortestAngle(awayYaw, Math.atan2(toX, toZ))) >
            RabbitBehaviour.FLEE_FLANKED
        ) {
          this.pickFleeTarget(rabbit, awayYaw);
        }
        if (rabbit.fleeTimer > 0) {
          rabbit.phase += delta * config.zigzagRate;
          wantedYaw =
            Math.atan2(rabbit.targetX - rabbit.x, rabbit.targetZ - rabbit.z) +
            Math.sin(rabbit.phase) * config.zigzagAngle;
          const gap = Math.sqrt(threatSquared);
          const near = Math.min(
            1,
            Math.max(
              0,
              (config.calmRadius - gap) /
                Math.max(1, config.calmRadius - fearRadius),
            ),
          );
          targetSpeed =
            config.fleeSpeed *
            (RabbitBehaviour.FLEE_BASE_SPEED +
              (1 - RabbitBehaviour.FLEE_BASE_SPEED) * near);
        }
        turnRate = config.turnRate * RabbitBehaviour.FLEE_TURN;
        if (rabbit.current === rabbit.hop) {
          rabbit.hop.timeScale = Math.max(
            config.hopRate.wander,
            (config.hopRate.flee * rabbit.speed) / config.fleeSpeed,
          );
        }
        break;
      }
      case RABBIT_STATE.dying:
      case RABBIT_STATE.dead:
      case RABBIT_STATE.gone:
        return;
    }

    this.move(rabbit, delta, wantedYaw, targetSpeed, turnRate);
  }

  public walkable(x: number, z: number, region: number): boolean {
    const { config, heightField } = this;
    if (x * x + z * z > this.landRadius * this.landRadius) return false;
    if (heightField.getHeight(x, z) < WATER.level + config.minAboveWater) {
      return false;
    }
    if (this.slope(x, z) > config.maxSlope) return false;
    if (this.navGrid.regionAt(x, z) !== region) return false;
    return this.regions.borderDistance(x, z) > config.borderMargin;
  }

  public startGrazing(rabbit: Rabbit, time: number): void {
    enterState(rabbit.clock, RABBIT_STATE.graze);
    rabbit.timer = time;
    this.play(rabbit, rabbit.idle, 1);
  }

  public play(
    rabbit: Rabbit,
    action: THREE.AnimationAction,
    rate: number,
  ): void {
    action.timeScale = rate;
    if (rabbit.current === action) return;
    action.reset();
    action.play();
    rabbit.current?.crossFadeTo(action, RabbitBehaviour.CROSSFADE, false);
    rabbit.current = action;
  }

  private graze(
    rabbit: Rabbit,
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
  ): void {
    rabbit.timer -= delta;
    if (rabbit.timer > 0) return;
    const { group } = rabbit;
    const safe = fearRadius * RabbitBehaviour.SAFE_SPOT;
    for (let i = 0; i < RabbitBehaviour.WANDER_TRIES; i++) {
      const angle = Math.random() * RabbitBehaviour.FULL_TURN;
      const distance = Math.sqrt(Math.random()) * this.config.homeRadius;
      const x = group.x + Math.cos(angle) * distance;
      const z = group.z + Math.sin(angle) * distance;
      const clear = (x - threatX) ** 2 + (z - threatZ) ** 2 > safe * safe;
      if (!clear || !this.walkable(x, z, group.region)) continue;
      rabbit.targetX = x;
      rabbit.targetZ = z;
      enterState(rabbit.clock, RABBIT_STATE.wander);
      this.play(rabbit, rabbit.hop, this.config.hopRate.wander);
      return;
    }
    rabbit.timer = RabbitBehaviour.WANDER_RETRY;
  }

  private pickFleeTarget(rabbit: Rabbit, awayYaw: number): void {
    const { group } = rabbit;
    const currentYaw = Math.atan2(
      rabbit.targetX - rabbit.x,
      rabbit.targetZ - rabbit.z,
    );
    const distance = rollRange(RabbitBehaviour.FLEE_DISTANCE);
    const half = (RabbitBehaviour.FLEE_HEADINGS - 1) / 2;
    let best = -Infinity;
    let bestX = 0;
    let bestZ = 0;
    for (let i = 0; i < RabbitBehaviour.FLEE_HEADINGS; i++) {
      const offset =
        ((i - half) / half) * RabbitBehaviour.FLEE_SPREAD +
        (Math.random() - 0.5) * RabbitBehaviour.FLEE_JITTER;
      const yaw = awayYaw + offset;
      const dirX = Math.sin(yaw);
      const dirZ = Math.cos(yaw);
      const open = RabbitBehaviour.FLEE_CHECKS.every((share) =>
        this.walkable(
          rabbit.x + dirX * distance * share,
          rabbit.z + dirZ * distance * share,
          group.region,
        ),
      );
      if (!open) continue;
      const x = rabbit.x + dirX * distance;
      const z = rabbit.z + dirZ * distance;
      const homeDistance = Math.hypot(x - group.x, z - group.z);
      const score =
        Math.cos(offset) -
        Math.max(0, homeDistance - this.config.leashRadius) *
          RabbitBehaviour.FLEE_LEASH_WEIGHT +
        Math.cos(shortestAngle(currentYaw, yaw)) *
          RabbitBehaviour.FLEE_KEEP_WEIGHT;
      if (score <= best) continue;
      best = score;
      bestX = x;
      bestZ = z;
    }
    if (best === -Infinity) {
      rabbit.fleeTimer = 0;
      rabbit.cornered = RabbitBehaviour.CORNERED_WAIT;
      return;
    }
    rabbit.targetX = bestX;
    rabbit.targetZ = bestZ;
    rabbit.fleeTimer = RabbitBehaviour.FLEE_HOLD;
  }

  private move(
    rabbit: Rabbit,
    delta: number,
    wantedYaw: number,
    targetSpeed: number,
    turnRate: number,
  ): void {
    const offset = shortestAngle(rabbit.yaw, wantedYaw);
    rabbit.yaw = capTurn(rabbit.yaw, wantedYaw, turnRate * delta);
    const accel =
      targetSpeed > rabbit.speed
        ? RabbitBehaviour.SPEED_UP
        : RabbitBehaviour.SLOW_DOWN;
    rabbit.speed += Math.max(
      -accel * delta,
      Math.min(accel * delta, targetSpeed - rabbit.speed),
    );
    if (Math.abs(offset) > RabbitBehaviour.HARD_TURN) {
      rabbit.speed *= RabbitBehaviour.HARD_TURN_BRAKE;
    }
    if (rabbit.speed > RabbitBehaviour.MIN_SPEED) {
      const nextX = rabbit.x + Math.sin(rabbit.yaw) * rabbit.speed * delta;
      const nextZ = rabbit.z + Math.cos(rabbit.yaw) * rabbit.speed * delta;
      const inland =
        nextX * nextX + nextZ * nextZ < this.landRadius * this.landRadius;
      const dry =
        this.heightField.getHeight(nextX, nextZ) >
        WATER.level + this.config.minAboveWater * RabbitBehaviour.WATER_GUARD;
      const gentle = this.slope(nextX, nextZ) <= this.config.cliffSlope;
      if (inland && dry && gentle) {
        rabbit.x = nextX;
        rabbit.z = nextZ;
      } else {
        rabbit.speed = 0;
        if (rabbit.clock.state === RABBIT_STATE.flee) rabbit.fleeTimer = 0;
        if (rabbit.clock.state === RABBIT_STATE.wander) {
          this.startGrazing(rabbit, RabbitBehaviour.BLOCKED_PAUSE);
        }
      }
    }
    rabbit.y = this.heightField.getHeight(rabbit.x, rabbit.z);
  }

  private slope(x: number, z: number): number {
    const step = RabbitBehaviour.SLOPE_STEP;
    const { heightField } = this;
    const alongX =
      heightField.getHeight(x + step, z) - heightField.getHeight(x - step, z);
    const alongZ =
      heightField.getHeight(x, z + step) - heightField.getHeight(x, z - step);
    return Math.hypot(alongX, alongZ) / (2 * step);
  }
}
