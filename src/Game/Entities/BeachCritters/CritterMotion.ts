import { CRITTER_STATE } from '../../../Config/beachCritters';
import { TERRAIN } from '../../../Config/terrain';
import { WATER } from '../../../Config/water';
import type {
  CrabConfig,
  Critter,
  CritterKindConfig,
  TurtleConfig,
} from '../../../Types/beachCritters';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { capTurn } from '../../Sim/Movement/turning';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';

export default class CritterMotion {
  private static readonly FULL_TURN = Math.PI * 2;
  private static readonly WANDER_TRIES = 5;
  private static readonly DASH_SPREAD = 0.8; // rad of random swerve on a crab's dash
  private static readonly HIDE_CROWD = 1.3; // times the fear radius that still sends a crab underground
  private static readonly WRIGGLE = 3; // rad/s a crab twists while digging in
  private static readonly SEAWARD_AWAY = 0.6; // weight of away from Inyo against straight out to sea
  private static readonly SURFACE_GAP = 0.05; // m
  private static readonly HARD_TURN = 1; // rad off the heading where a turtle slows
  private static readonly TURNING_PACE = 0.25; // share of speed while turning hard
  private static readonly BRAKE = 1.5; // braking against speeding up
  private static readonly MIN_SPEED = 0.005; // m/s
  private static readonly WATER_GUARD = 0.5; // of minAboveWater, the per-frame water check
  private static readonly HEIGHT_GUARD = 0.5; // m over maxAboveWater the per-frame check allows

  private readonly heightField: HeightField;
  private readonly exclusions: Float32Array; // x, z, radius per circle the critters keep out of
  private readonly exclusionStride: number; // floats per exclusion row
  private readonly innerRadius: number; // m, inner edge of the sand ring
  private readonly outerRadius: number; // m, sea floor past the waterline

  public constructor(
    heightField: HeightField,
    exclusions: Float32Array,
    exclusionStride: number,
  ) {
    this.heightField = heightField;
    this.exclusions = exclusions;
    this.exclusionStride = exclusionStride;
    this.innerRadius = TERRAIN.islandRadius - TERRAIN.beachWidth;
    this.outerRadius = TERRAIN.islandRadius + TERRAIN.beachWidth * 0.25;
  }

  public sand(x: number, z: number, config: CritterKindConfig): boolean {
    const radiusSquared = x * x + z * z;
    if (
      radiusSquared < this.innerRadius * this.innerRadius ||
      radiusSquared > this.outerRadius * this.outerRadius
    ) {
      return false;
    }
    const height = this.heightField.getHeight(x, z) - WATER.level;
    if (height < config.minAboveWater || height > config.maxAboveWater) {
      return false;
    }
    if (this.slope(x, z) > config.maxSlope) return false;
    return !this.excluded(x, z);
  }

  public rest(critter: Critter, config: CritterKindConfig): void {
    enterState(critter.clock, CRITTER_STATE.idle);
    critter.timer = rollRange(config.idleTime);
  }

  public stepCrab(
    critter: Critter,
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
    config: CrabConfig,
  ): boolean {
    const awayX = critter.x - threatX;
    const awayZ = critter.z - threatZ;
    const threatSquared = awayX * awayX + awayZ * awayZ;
    let targetSpeed = 0;

    if (
      critter.clock.state <= CRITTER_STATE.walk &&
      threatSquared < fearRadius * fearRadius
    ) {
      this.dash(critter, Math.atan2(awayX, awayZ), config, true);
    }

    switch (critter.clock.state) {
      case CRITTER_STATE.idle:
        this.idle(critter, delta, config);
        break;
      case CRITTER_STATE.walk:
        targetSpeed = this.walk(critter, config);
        break;
      case CRITTER_STATE.flee: {
        critter.timer -= delta;
        targetSpeed = config.fleeSpeed;
        if (critter.timer > 0) break;
        const crowd = fearRadius * CritterMotion.HIDE_CROWD;
        if (threatSquared < crowd * crowd) {
          enterState(critter.clock, CRITTER_STATE.hide);
        } else {
          this.rest(critter, config);
        }
        break;
      }
      case CRITTER_STATE.hide:
        critter.speed = 0;
        critter.sink += (config.hideDepth / config.hideTime) * delta;
        critter.yaw += delta * CritterMotion.WRIGGLE;
        return critter.sink >= config.hideDepth;
      case CRITTER_STATE.gone:
      case CRITTER_STATE.dying:
      case CRITTER_STATE.dead:
        return false;
    }

    if (targetSpeed > 0) {
      const left = critter.moveYaw + Math.PI / 2;
      const right = critter.moveYaw - Math.PI / 2;
      const side =
        Math.abs(shortestAngle(critter.yaw, left)) <
        Math.abs(shortestAngle(critter.yaw, right))
          ? left
          : right;
      critter.yaw = capTurn(critter.yaw, side, config.turnRate * delta);
    }
    const moved = this.move(
      critter,
      delta,
      targetSpeed,
      critter.moveYaw,
      config,
      false,
    );
    if (!moved) {
      if (critter.clock.state === CRITTER_STATE.flee) {
        enterState(critter.clock, CRITTER_STATE.hide);
      } else if (critter.clock.state === CRITTER_STATE.walk) {
        this.rest(critter, config);
      }
    }
    return false;
  }

  public stepTurtle(
    critter: Critter,
    delta: number,
    threatX: number,
    threatZ: number,
    fearRadius: number,
    config: TurtleConfig,
  ): boolean {
    const awayX = critter.x - threatX;
    const awayZ = critter.z - threatZ;
    const threatSquared = awayX * awayX + awayZ * awayZ;
    let targetSpeed = 0;

    if (
      critter.clock.state <= CRITTER_STATE.walk &&
      threatSquared < fearRadius * fearRadius
    ) {
      enterState(critter.clock, CRITTER_STATE.flee);
    }

    switch (critter.clock.state) {
      case CRITTER_STATE.idle:
        this.idle(critter, delta, config);
        break;
      case CRITTER_STATE.walk:
        targetSpeed = this.walk(critter, config);
        break;
      case CRITTER_STATE.flee: {
        const radius = Math.hypot(critter.x, critter.z) || 1;
        const gap = Math.sqrt(threatSquared) || 1;
        const away = CritterMotion.SEAWARD_AWAY;
        critter.moveYaw = Math.atan2(
          critter.x / radius + (away * awayX) / gap,
          critter.z / radius + (away * awayZ) / gap,
        );
        targetSpeed = config.fleeSpeed;
        if (
          critter.y + CritterMotion.SURFACE_GAP <
          WATER.level - config.diveDepth
        ) {
          return true;
        }
        break;
      }
      case CRITTER_STATE.hide:
      case CRITTER_STATE.gone:
      case CRITTER_STATE.dying:
      case CRITTER_STATE.dead:
        return false;
    }

    const offset = shortestAngle(critter.yaw, critter.moveYaw);
    if (targetSpeed > 0) {
      critter.yaw = capTurn(
        critter.yaw,
        critter.moveYaw,
        config.turnRate * delta,
      );
    }
    const pace =
      Math.abs(offset) > CritterMotion.HARD_TURN
        ? CritterMotion.TURNING_PACE
        : 1;
    const toSea = critter.clock.state === CRITTER_STATE.flee;
    const moved = this.move(
      critter,
      delta,
      targetSpeed * pace,
      critter.yaw,
      config,
      toSea,
    );
    if (!moved && critter.clock.state === CRITTER_STATE.walk) {
      this.rest(critter, config);
    }
    return false;
  }

  public dash(
    critter: Critter,
    awayYaw: number,
    config: CrabConfig,
    swerve: boolean,
  ): void {
    enterState(critter.clock, CRITTER_STATE.flee);
    critter.timer = rollRange(config.fleeTime);
    critter.moveYaw = swerve
      ? awayYaw + (Math.random() - 0.5) * CritterMotion.DASH_SPREAD
      : awayYaw;
  }

  private idle(
    critter: Critter,
    delta: number,
    config: CritterKindConfig,
  ): void {
    critter.timer -= delta;
    if (critter.timer > 0) return;
    for (let i = 0; i < CritterMotion.WANDER_TRIES; i++) {
      const angle = Math.random() * CritterMotion.FULL_TURN;
      const distance = config.wanderMin + Math.random() * config.wanderRadius;
      const x = critter.homeX + Math.cos(angle) * distance;
      const z = critter.homeZ + Math.sin(angle) * distance;
      if (!this.sand(x, z, config)) continue;
      critter.targetX = x;
      critter.targetZ = z;
      enterState(critter.clock, CRITTER_STATE.walk);
      return;
    }
    critter.timer = config.wanderRetry;
  }

  private walk(critter: Critter, config: CritterKindConfig): number {
    const toX = critter.targetX - critter.x;
    const toZ = critter.targetZ - critter.z;
    if (toX * toX + toZ * toZ < config.arrive * config.arrive) {
      this.rest(critter, config);
      return 0;
    }
    critter.moveYaw = Math.atan2(toX, toZ);
    return config.wanderSpeed;
  }

  private move(
    critter: Critter,
    delta: number,
    targetSpeed: number,
    heading: number,
    config: CritterKindConfig,
    toSea: boolean,
  ): boolean {
    const accel =
      targetSpeed > critter.speed
        ? config.acceleration
        : config.acceleration * CritterMotion.BRAKE;
    critter.speed += Math.max(
      -accel * delta,
      Math.min(accel * delta, targetSpeed - critter.speed),
    );
    let moved = true;
    if (critter.speed > CritterMotion.MIN_SPEED) {
      const nextX = critter.x + Math.sin(heading) * critter.speed * delta;
      const nextZ = critter.z + Math.cos(heading) * critter.speed * delta;
      if (this.open(nextX, nextZ, config, toSea)) {
        critter.x = nextX;
        critter.z = nextZ;
      } else {
        critter.speed = 0;
        moved = false;
      }
    }
    critter.y = this.heightField.getHeight(critter.x, critter.z);
    return moved;
  }

  private open(
    x: number,
    z: number,
    config: CritterKindConfig,
    toSea: boolean,
  ): boolean {
    const radiusSquared = x * x + z * z;
    const inner = radiusSquared > this.innerRadius * this.innerRadius;
    if (toSea) return inner;
    const height = this.heightField.getHeight(x, z) - WATER.level;
    return (
      inner &&
      radiusSquared < this.outerRadius * this.outerRadius &&
      height > config.minAboveWater * CritterMotion.WATER_GUARD &&
      height < config.maxAboveWater + CritterMotion.HEIGHT_GUARD
    );
  }

  private excluded(x: number, z: number): boolean {
    const { exclusions, exclusionStride } = this;
    for (let i = 0; i < exclusions.length; i += exclusionStride) {
      const radius = exclusions[i + 2] ?? 0;
      const dx = x - (exclusions[i] ?? 0);
      const dz = z - (exclusions[i + 1] ?? 0);
      if (dx * dx + dz * dz < radius * radius) return true;
    }
    return false;
  }

  private slope(x: number, z: number): number {
    const { heightField } = this;
    const alongX =
      heightField.getHeight(x + 1, z) - heightField.getHeight(x - 1, z);
    const alongZ =
      heightField.getHeight(x, z + 1) - heightField.getHeight(x, z - 1);
    return Math.hypot(alongX, alongZ) / 2;
  }
}
