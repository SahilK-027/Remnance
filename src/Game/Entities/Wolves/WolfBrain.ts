import * as THREE from 'three';
import { WOLF_STATE, WOLVES } from '../../../Config/wolves';
import type { NavAvoid, NavPoint } from '../../../Types/navigation';
import type {
  PetLure,
  WildWolvesConfig,
  Wolf,
  WolfBlow,
  WolfCompanion,
  WolfPack,
  WolfPlayOptions,
  WolfPreySource,
  WolfQuarry,
  WolfSenses,
  WolfShield,
  WolfState,
  WolfTarget,
} from '../../../Types/wolves';
import { enterState, tickState } from '../../Sim/Behaviour/stateMachine';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type PathFinder from '../../Sim/Navigation/PathFinder';
import type Steering from '../../Sim/Navigation/Steering';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';

export default class WolfBrain {
  private static readonly AWARE_MAX = 1.2;
  private static readonly NEAR_SIGHT = 10;
  private static readonly SIGHT_EVERY = 6;
  private static readonly SKIP_EVERY = 3;
  private static readonly GOAL_MOVED = 2.25;
  private static readonly WAYPOINT_REACHED = 1.4;
  private static readonly ARRIVE = 2.5;
  private static readonly GRAZE_ANGLES = [0.35, -0.35, 0.7, -0.7];
  private static readonly FLEE_GIVE_UP = 30;
  private static readonly PANIC_RUN = 2.5; // how long a burning wolf runs before it minds Inyo again
  private static readonly FLEE_RUN = 6;
  private static readonly DOWNED_CALM = 40;
  private static readonly TEAR_FREE_REACH = 3; // Kiro this near takes the bite when a pinned wolf tears free
  private static readonly PASS_SPEED = 4; // how fast Kiro is eased out of Inyo's way when he runs past her
  private static readonly SHOVE_END = 0.2;
  private static readonly SPREAD_SLACK = 0.85; // of an even share of the ring, near enough to stand and watch
  private static readonly CREEP_UNTIL = 3; // past her walk a wolf keeps up instead
  private static readonly SIDE_SIGHT = 0.3; // cosine from her facing, past it she does not see a wolf

  private readonly config = WOLVES.wild;
  private readonly heightField: HeightField;
  private readonly grid: NavGrid;
  private readonly paths: PathFinder;
  private readonly steering: Steering;
  private readonly senses: WolfSenses;
  private readonly kiro: WolfQuarry; // Kiro as a target, filled each frame by the owner
  private readonly prey: WolfPreySource;
  private readonly target: WolfTarget;
  private readonly shield: () => WolfShield | null;
  private readonly core: NavPoint; // nearest point of Inyo, or of the pet she rides, to a wolf
  private readonly avoid: NavAvoid[];
  private readonly avoidInyo: { x: number; z: number; radius: number };
  private readonly avoidKiro: { x: number; z: number; radius: number };
  private readonly point: NavPoint;
  private quarry: WolfQuarry; // whoever the wolf being thought about fights
  private isHoming: boolean; // a give-up spreading through the pack
  private bites: () => void;

  public frame: number;
  public companion: WolfCompanion | null;
  public lure: PetLure | null; // the one enemy a pet holds off Inyo

  public constructor(
    heightField: HeightField,
    grid: NavGrid,
    paths: PathFinder,
    steering: Steering,
    senses: WolfSenses,
    kiro: WolfQuarry,
    prey: WolfPreySource,
    target: WolfTarget,
    shield: () => WolfShield | null,
  ) {
    this.heightField = heightField;
    this.grid = grid;
    this.paths = paths;
    this.steering = steering;
    this.senses = senses;
    this.kiro = kiro;
    this.prey = prey;
    this.target = target;
    this.shield = shield;
    this.core = { x: 0, z: 0 };
    this.avoid = [];
    this.avoidInyo = { x: 0, z: 0, radius: 1 };
    this.avoidKiro = { x: 0, z: 0, radius: WOLVES.wild.kiroGap };
    this.point = { x: 0, z: 0 };
    this.quarry = senses;
    this.isHoming = false;
    this.bites = () => undefined;
    this.frame = 0;
    this.companion = null;
    this.lure = null;
  }

  public set onBite(callback: () => void) {
    this.bites = callback;
  }

  public static isHunting(state: WolfState): boolean {
    return state >= WOLF_STATE.stalk && state <= WOLF_STATE.retreat;
  }

  public static isAlive(state: WolfState): boolean {
    return state <= WOLF_STATE.eat;
  }

  public static isAttacking(state: WolfState): boolean {
    return state >= WOLF_STATE.rush && state <= WOLF_STATE.recover;
  }

  public static movesItself(state: WolfState): boolean {
    return state === WOLF_STATE.lunge || state === WOLF_STATE.backstep;
  }

  public lead(pack: WolfPack): Wolf | null {
    for (const member of pack.members) {
      if (WolfBrain.isAlive(member.clock.state) && member.rig) return member;
    }
    return null;
  }

  public prepareHome(wolf: Wolf): void {
    if (wolf.isHomeReady) return;
    wolf.isHomeReady = true;
    const point = this.point;
    if (
      this.grid.nearestWalkable(wolf.homeX, wolf.homeZ, wolf.region, point, 8)
    ) {
      wolf.homeX = point.x;
      wolf.homeZ = point.z;
    }
    if (wolf.clock.state === WOLF_STATE.wander) {
      wolf.x = wolf.homeX;
      wolf.z = wolf.homeZ;
      wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    }
    const start = Math.random() * Math.PI * 2;
    const count = this.config.patrolPoints;
    wolf.patrol.length = 0;
    for (let k = 0; k < count; k++) {
      const angle =
        start +
        (k / count) * Math.PI * 2 +
        THREE.MathUtils.randFloat(-0.3, 0.3);
      const radius =
        this.rangeOf(wolf).homeRadius * THREE.MathUtils.randFloat(0.45, 1);
      if (
        this.grid.nearestWalkable(
          wolf.homeX + Math.sin(angle) * radius,
          wolf.homeZ + Math.cos(angle) * radius,
          wolf.region,
          point,
          6,
        )
      ) {
        wolf.patrol.push({ x: point.x, z: point.z });
      }
    }
    wolf.patrolIndex = Math.floor(
      Math.random() * Math.max(1, wolf.patrol.length),
    );
  }

  public syncPack(pack: WolfPack, delta: number): void {
    const config = this.config;
    const inyo = this.senses;
    if (pack.voiceTime > 0) pack.voiceTime -= delta;
    if (pack.members.length < 2) return;
    const hadAttacker = pack.attacker;
    const { attacker, kiroAttacker } = pack;
    if (
      attacker &&
      !(
        attacker.isShown &&
        WolfBrain.isAttacking(attacker.clock.state) &&
        !attacker.isOnKiro
      )
    ) {
      pack.attacker = null;
    }
    if (
      kiroAttacker &&
      !(
        kiroAttacker.isShown &&
        WolfBrain.isAttacking(kiroAttacker.clock.state) &&
        kiroAttacker.isOnKiro
      )
    ) {
      pack.kiroAttacker = null;
    }
    let hunter: Wolf | null = null;
    let alert: Wolf | null = null;
    let alive = 0;
    for (const member of pack.members) {
      const { state } = member.clock;
      if (!member.isShown || !WolfBrain.isAlive(state)) continue;
      alive++;
      if (WolfBrain.isHunting(state)) hunter ??= member;
      else if (state === WOLF_STATE.alert) alert ??= member;
      if (WolfBrain.isAttacking(state)) {
        if (member.isOnKiro) pack.kiroAttacker ??= member;
        else pack.attacker ??= member;
      }
    }
    if (hadAttacker && !pack.attacker) {
      const { onFoot, onKuma } = config.pack.attackGap;
      pack.attackGap = this.shield() ? onKuma : onFoot;
    }
    if (pack.attackGap > 0) pack.attackGap -= delta;
    if (hunter && !pack.isHunting) {
      pack.isHunting = true;
      pack.startCount = alive;
      pack.isBroken = false;
    } else if (!hunter) {
      pack.isHunting = false;
    }
    if (!pack.leader || !WolfBrain.canLead(pack.leader))
      pack.leader = hunter ?? alert;
    for (const member of pack.members) {
      const { state } = member.clock;
      if (
        !member.isShown ||
        !WolfBrain.isAlive(state) ||
        WolfBrain.isHunting(state) ||
        state === WOLF_STATE.return ||
        member.calm > 0
      ) {
        member.joinTime = -1;
        continue;
      }
      if (!hunter && !alert) continue;
      if (state !== WOLF_STATE.alert) {
        member.noticeTime -= delta;
        if (member.noticeTime > 0) continue;
        member.prey = null;
        member.aware = Math.max(member.aware, config.alertAt);
        this.alert(member);
      } else if (hunter && inyo.isReachable && inyo.region === member.region) {
        if (member.joinTime < 0) member.joinTime = rollRange(config.pack.join);
        member.joinTime -= delta;
        if (member.joinTime <= 0) {
          member.joinTime = -1;
          member.prey = null;
          this.engage(member, Math.hypot(inyo.x - member.x, inyo.z - member.z));
        }
      }
    }
  }

  public packLoss(wolf: Wolf): void {
    const pack = wolf.pack;
    if (pack.members.length < 2 || !pack.isHunting || pack.isBroken) return;
    let alive = 0;
    for (const member of pack.members) {
      if (member.isShown && WolfBrain.isAlive(member.clock.state)) alive++;
    }
    if (alive === 0 || alive > Math.floor(pack.startCount / 2)) return;
    pack.isBroken = true;
    const flee = pack.isGuard
      ? this.config.pack.guardFlee
      : this.config.pack.flee;
    if (Math.random() >= flee) return;
    for (const member of pack.members) {
      if (
        !member.isShown ||
        !WolfBrain.isHunting(member.clock.state) ||
        member.pinTime > 0
      ) {
        continue;
      }
      this.goHome(member);
      member.calm = WolfBrain.FLEE_GIVE_UP;
      member.fleeTime = WolfBrain.FLEE_RUN;
    }
  }

  public breakOff(wolf: Wolf): void {
    const { state } = wolf.clock;
    if (WolfBrain.isHunting(state) || state === WOLF_STATE.alert) {
      this.goHome(wolf);
      wolf.calm = WolfBrain.DOWNED_CALM;
    }
  }

  public think(wolf: Wolf, delta: number, inyoDistance: number): void {
    const config = this.config;
    const inyo = this.senses;
    const rig = wolf.rig;
    if (!rig) return;
    const homeDistance = Math.hypot(wolf.x - wolf.homeX, wolf.z - wolf.homeZ);
    tickState(wolf.clock, delta);
    wolf.desiredSpeed = 0;
    wolf.isFacing = false;
    wolf.turnScale = 1;
    if (wolf.grazeTime > 0) wolf.grazeTime -= delta;
    if (wolf.staggerTime > 0) wolf.staggerTime -= delta;
    if (wolf.baitTime > 0) wolf.baitTime -= delta;
    if (wolf.hunger > 0) wolf.hunger -= delta;

    if (WolfBrain.isHunting(wolf.clock.state)) this.pickTarget(wolf);
    else wolf.isOnKiro = false;
    const target = wolf.isOnKiro ? this.kiro : inyo;
    this.quarry = target;
    const distance = wolf.isOnKiro
      ? Math.hypot(target.x - wolf.x, target.z - wolf.z)
      : inyoDistance;
    const toTarget = Math.atan2(target.x - wolf.x, target.z - wolf.z);
    const toInyo = Math.atan2(inyo.x - wolf.x, inyo.z - wolf.z);
    const reach = target.isReachable && target.region === wolf.region;

    if (
      inyo.impact &&
      !WolfBrain.isHunting(wolf.clock.state) &&
      this.nearImpact(wolf, config.nearMiss.startle)
    ) {
      wolf.calm = 0;
      wolf.aware = Math.max(wolf.aware, 1);
      if (wolf.clock.state !== WOLF_STATE.alert) {
        wolf.prey = null;
        this.alert(wolf);
      }
    }

    if (WolfBrain.isHunting(wolf.clock.state)) {
      if (wolf.angry > 0) wolf.angry -= delta;
      if (
        wolf.pinTime <= 0 &&
        !wolf.isTossed &&
        ((distance > config.loseRadius && wolf.angry <= 0) ||
          homeDistance > this.rangeOf(wolf).leashRadius)
      ) {
        this.goHome(wolf);
        return;
      }
      const noRoute =
        !reach || (!wolf.routeOk && wolf.clock.state !== WOLF_STATE.retreat);
      wolf.lostTime = noRoute
        ? wolf.lostTime + delta
        : Math.max(0, wolf.lostTime - delta * 2);
      if (wolf.lostTime > (reach ? config.lostTime : config.shore.time)) {
        this.goHome(wolf, false, true);
        return;
      }
      if (this.dodge(wolf, delta, distance, reach, toInyo)) return;
      const { state } = wolf.clock;
      if (
        !wolf.isOnKiro &&
        !reach &&
        inyo.isPresent &&
        !inyo.isDowned &&
        (state === WOLF_STATE.stalk ||
          state === WOLF_STATE.circle ||
          state === WOLF_STATE.rush)
      ) {
        this.shore(wolf, delta, toTarget);
        return;
      }
      wolf.shoreHold = 0;
    }

    switch (wolf.clock.state) {
      case WOLF_STATE.wander:
        this.wander(wolf, delta, distance);
        break;
      case WOLF_STATE.alert:
        this.sense(wolf, delta, distance);
        this.faceTo(wolf, toTarget);
        if (wolf.timer > 0) {
          wolf.timer -= delta;
          if (wolf.timer <= 0) {
            rig.play(Math.random() < 0.4 ? 'LookAround' : 'Idle', {
              fade: 0.4,
            });
          }
        }
        if (
          reach &&
          this.hasLooked(wolf) &&
          (wolf.aware >= config.engageAt - config.boldRange * 0.5 * wolf.bold ||
            distance < config.engageNear)
        ) {
          this.engage(wolf, distance);
        } else if (wolf.aware < 0.12) {
          this.rest(wolf, 'LookAround');
          wolf.calm = 3;
        }
        break;
      case WOLF_STATE.stalk:
        this.stalkStep(wolf, delta, distance, reach, toTarget);
        break;
      case WOLF_STATE.circle:
        this.circleStep(wolf, delta, distance, reach, toTarget);
        break;
      case WOLF_STATE.rush:
        this.rushStep(wolf, delta, distance);
        break;
      case WOLF_STATE.windup:
        this.windupStep(wolf, delta, distance, reach, toTarget);
        break;
      case WOLF_STATE.lunge:
        wolf.desiredYaw = wolf.lungeYaw;
        wolf.timer -= delta;
        if (wolf.timer <= 0) {
          const hit = this.bite(wolf);
          if (
            !hit &&
            !wolf.isDoubled &&
            reach &&
            distance < config.lungeFrom + 2 &&
            Math.random() < config.doubleLunge
          ) {
            wolf.isDoubled = true;
            this.windup(wolf, false, true);
            break;
          }
          wolf.isDoubled = false;
          if (
            hit &&
            !wolf.isOnKiro &&
            !this.shield() &&
            Math.random() <
              (config.breakFree.afterBite[wolf.pack.members.length - 1] ?? 0)
          ) {
            this.breakFree(wolf, toTarget);
            break;
          }
          wolf.isCountering = false;
          enterState(wolf.clock, WOLF_STATE.recover);
          wolf.timer =
            rig.play('AttackEnd', { loop: false, fade: 0.05 }) || 0.2;
          wolf.speed = 0;
        }
        break;
      case WOLF_STATE.recover:
        this.faceTo(wolf, toTarget);
        wolf.timer -= delta;
        if (wolf.timer <= 0) this.backStep(wolf);
        break;
      case WOLF_STATE.backstep:
        this.faceTo(wolf, toTarget);
        wolf.timer -= delta;
        if (wolf.timer <= 0) {
          if (wolf.isCountering && reach && this.mayAttack(wolf)) {
            this.rush(wolf);
            wolf.isFeint = false;
          } else if (
            reach &&
            (wolf.isReRush || Math.random() < config.reRushChance) &&
            this.mayAttack(wolf)
          ) {
            this.rush(wolf);
          } else {
            this.circle(wolf);
          }
          wolf.isReRush = false;
        }
        break;
      case WOLF_STATE.prey:
        this.preyStep(wolf, delta, distance, homeDistance);
        break;
      case WOLF_STATE.eat:
        this.eatStep(wolf, delta, distance);
        break;
      case WOLF_STATE.flinch:
        if (wolf.pinTime > 0) {
          this.pinned(wolf, delta);
          break;
        }
        if (wolf.isTossed) {
          this.getUp(wolf, delta);
          break;
        }
        this.faceTo(wolf, toTarget);
        wolf.timer -= delta;
        if (wolf.timer > 0) break;
        if (wolf.staggers >= config.breakFree.cuts) {
          this.breakFree(wolf, toTarget);
        } else if (
          wolf.hp <= config.retreatHp &&
          !wolf.hasRetreated &&
          Math.random() < config.retreatChance &&
          this.pickRetreat(wolf)
        ) {
          wolf.hasRetreated = true;
          this.set(wolf, WOLF_STATE.retreat);
        } else if (distance < config.flinchLostDistance) {
          wolf.hasRetreated = true;
          if (!reach || !this.counter(wolf, config.counterChance.flinch))
            this.circle(wolf);
        } else {
          this.stalk(wolf);
        }
        break;
      case WOLF_STATE.retreat: {
        if (wolf.holdTime > 0) {
          wolf.holdTime -= delta;
          this.faceTo(wolf, toTarget);
          if (wolf.holdTime <= 0 || distance < 8) this.stalk(wolf, false);
          break;
        }
        const left = this.goTo(
          wolf,
          wolf.retreatX,
          wolf.retreatZ,
          config.chaseSpeed,
          delta,
        );
        if (wolf.fleeTime > 0) wolf.fleeTime -= delta;
        else if (distance < 5 && wolf.clock.elapsed > 0.8) {
          this.circle(wolf);
          break;
        }
        if (left < 2 || wolf.clock.elapsed > 7 || !wolf.routeOk) {
          wolf.holdTime = rollRange(config.regroupTime);
          rig.play('Idle', { fade: 0.3 });
        }
        break;
      }
      case WOLF_STATE.return: {
        this.sense(wolf, delta, distance);
        if (
          wolf.baitTime > 0 &&
          reach &&
          distance < config.baitRadius &&
          homeDistance < this.rangeOf(wolf).leashRadius * 0.8
        ) {
          wolf.baitTime = 0;
          wolf.calm = 0;
          this.engage(wolf, distance);
          break;
        }
        if (
          wolf.calm <= 0 &&
          reach &&
          wolf.aware >= config.alertAt &&
          homeDistance < this.rangeOf(wolf).leashRadius * 0.6
        ) {
          this.alert(wolf);
          break;
        }
        if (wolf.fleeTime > 0) wolf.fleeTime -= delta;
        const left = this.goTo(
          wolf,
          wolf.homeX,
          wolf.homeZ,
          wolf.fleeTime > 0 ? config.chaseSpeed : rig.clipSpeed('Trot') * 0.7,
          delta,
        );
        if (left < 2 || wolf.stuckTime > 3) {
          this.heal(wolf);
          this.rest(wolf);
        }
        break;
      }
      case WOLF_STATE.downed:
      case WOLF_STATE.dead:
      case WOLF_STATE.fade:
      case WOLF_STATE.gone:
        break;
    }
  }

  public body(
    wolf: Wolf,
    delta: number,
    other: { readonly x: number; readonly z: number } | null = null,
  ): void {
    const config = this.config;
    const rig = wolf.rig;
    if (!rig) return;
    const inyo = this.senses;
    const { state } = wolf.clock;
    const exact =
      WolfBrain.movesItself(state) ||
      (state === WOLF_STATE.windup && !wolf.isRunBite);
    if (exact || !Number.isFinite(wolf.headingX)) {
      wolf.headingX = Math.sin(wolf.desiredYaw);
      wolf.headingZ = Math.cos(wolf.desiredYaw);
    } else {
      const share = 1 - Math.exp(-delta / config.turn.headingSmooth);
      wolf.headingX += (Math.sin(wolf.desiredYaw) - wolf.headingX) * share;
      wolf.headingZ += (Math.cos(wolf.desiredYaw) - wolf.headingZ) * share;
    }
    const goalYaw =
      wolf.headingX * wolf.headingX + wolf.headingZ * wolf.headingZ > 1e-6
        ? Math.atan2(wolf.headingX, wolf.headingZ)
        : wolf.desiredYaw;
    const offset = shortestAngle(wolf.agent.yaw, goalYaw);
    const maxRate =
      config.turn.turnRate *
      wolf.turnScale *
      (wolf.isFacing ? config.turn.faceScale : 1);
    const wantedRate = THREE.MathUtils.clamp(
      offset * config.turn.turnGain,
      -maxRate,
      maxRate,
    );
    const step = config.turn.turnAccel * delta;
    wolf.yawVelocity += THREE.MathUtils.clamp(
      wantedRate - wolf.yawVelocity,
      -step,
      step,
    );
    wolf.agent.yaw += wolf.yawVelocity * delta;
    const { x: fromX, z: fromZ } = wolf;

    if (WolfBrain.movesItself(state)) {
      if (state === WOLF_STATE.lunge)
        this.move(wolf, wolf.lungeSpeed, wolf.lungeYaw, delta);
      else
        this.move(
          wolf,
          -(config.backStep / config.backStepTime),
          wolf.agent.yaw,
          delta,
        );
    } else {
      let target = wolf.desiredSpeed;
      if (target > 0) {
        const turnShare =
          1 - THREE.MathUtils.clamp((Math.abs(offset) - 0.5) / 1.6, 0, 0.75);
        const grade = this.grid.grade(wolf.x, wolf.z, wolf.agent.yaw);
        const slopeShare =
          grade > 0
            ? Math.max(WOLVES.uphillFloor, 1 - grade * WOLVES.uphill)
            : Math.min(WOLVES.downhillCap, 1 - grade * WOLVES.downhill);
        target *= turnShare * slopeShare;
      }
      const accel = target > wolf.speed ? 7 : 11;
      wolf.speed += THREE.MathUtils.clamp(
        target - wolf.speed,
        -accel * delta,
        accel * delta,
      );
      this.move(wolf, wolf.speed, wolf.agent.yaw, delta);
      if (!wolf.isFacing || wolf.speed > 0.25) this.locomote(wolf);
      else this.turnInPlace(wolf, offset);
    }

    this.grid.slideRoundProps(fromX, fromZ, wolf);
    const moved = Math.hypot(wolf.x - wolf.lastX, wolf.z - wolf.lastZ);
    const want = wolf.desiredSpeed * delta;
    if (!wolf.isFacing && want > 0.01 && moved < want * 0.25)
      wolf.stuckTime += delta;
    else wolf.stuckTime = Math.max(0, wolf.stuckTime - delta * 2);
    if (wolf.stuckTime > 0.8 && !wolf.hasStuckFlip) {
      wolf.hasStuckFlip = true;
      wolf.pathTime = 0;
      wolf.agent.side = -wolf.agent.side;
    } else if (wolf.stuckTime === 0) {
      wolf.hasStuckFlip = false;
    }
    wolf.lastX = wolf.x;
    wolf.lastZ = wolf.z;

    this.drift(wolf, delta);
    const shield = this.shield();
    const core = this.coreNear(wolf.x, wolf.z, shield);
    const gap = config.minGap * rig.sizeScale + (shield?.gap ?? 0);
    const awayX = wolf.x - core.x;
    const awayZ = wolf.z - core.z;
    const awaySquared = awayX * awayX + awayZ * awayZ;
    if (inyo.isReachable && awaySquared < gap * gap && awaySquared > 1e-6) {
      const away = Math.sqrt(awaySquared);
      const push = Math.min(gap - away, this.pushLimit(wolf, moved, delta));
      const scale = 1 + push / away;
      const nextX = core.x + awayX * scale;
      const nextZ = core.z + awayZ * scale;
      if (this.grid.canStep(wolf.x, wolf.z, nextX, nextZ, wolf.region)) {
        wolf.x = nextX;
        wolf.z = nextZ;
      }
    }
    if (other) this.apart(wolf, other, this.config.kiroGap * rig.sizeScale);
    const kuma = this.lure?.kuma;
    if (kuma && this.lure?.isPulled(wolf))
      this.apart(
        wolf,
        this.coreNear(wolf.x, wolf.z, kuma.shield, kuma),
        config.minGap * rig.sizeScale + kuma.shield.gap,
      );
    const pack = wolf.pack;
    if (pack.members.length > 1) {
      for (const member of pack.members) {
        if (
          member !== wolf &&
          member.isShown &&
          WolfBrain.isAlive(member.clock.state)
        ) {
          this.apart(wolf, member, config.pack.matesGap * rig.sizeScale);
        }
      }
    }
    this.grid.slideRoundProps(fromX, fromZ, wolf);
    wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
  }

  public coreNear(
    x: number,
    z: number,
    shield: WolfShield | null,
    middle: Pick<WolfQuarry, 'x' | 'z' | 'facingX' | 'facingZ'> = this.senses,
  ): NavPoint {
    const { core } = this;
    const half = shield?.halfLength ?? 0;
    const along = THREE.MathUtils.clamp(
      (x - middle.x) * middle.facingX + (z - middle.z) * middle.facingZ,
      -half,
      half,
    );
    core.x = middle.x + middle.facingX * along;
    core.z = middle.z + middle.facingZ * along;
    return core;
  }

  public set(wolf: Wolf, state: WolfState): void {
    if (state !== WOLF_STATE.flinch) {
      wolf.pinTime = 0;
      wolf.isTossed = false;
    }
    wolf.isCountering &&= WolfBrain.canCounter(state);
    enterState(wolf.clock, state);
    wolf.pathTime = 0;
    wolf.stuckTime = 0;
  }

  public rest(wolf: Wolf, clip?: string): void {
    this.set(wolf, WOLF_STATE.wander);
    wolf.isWalking = false;
    wolf.timer = rollRange(this.config.restTime);
    const roll = Math.random();
    wolf.rig?.play(
      clip ?? (roll < 0.4 ? 'Idle' : roll < 0.7 ? 'LookAround' : 'Eat'),
      {
        fade: 0.4,
      },
    );
  }

  public stalk(wolf: Wolf, roar = false): void {
    this.set(wolf, WOLF_STATE.stalk);
    this.followLead(wolf);
    this.pickApproach(wolf);
    wolf.holdTime = roar ? this.speak(wolf, 'Roar', 0.15) : 0;
  }

  public flinch(wolf: Wolf): void {
    if (wolf.isTossed) return;
    this.set(wolf, WOLF_STATE.flinch);
    wolf.isRunBite = false;
    wolf.speed *= 0.3;
    wolf.holdTime = 0;
    wolf.timer = this.play(
      wolf,
      'Flinch',
      { loop: false, fade: 0.08, restart: true },
      0.5,
    );
  }

  public maul(wolf: Wolf, blow: WolfBlow): void {
    const { yaw, shove, isToss, hits } = blow;
    const { breakFree } = this.config;
    const { state } = wolf.clock;
    wolf.lostTime = 0;
    wolf.angry = Math.max(wolf.angry, 10);
    wolf.aware = WolfBrain.AWARE_MAX;
    wolf.calm = 0;
    wolf.baitTime = 0;
    wolf.prey = null;
    const isBiting = state === WOLF_STATE.windup || state === WOLF_STATE.lunge;
    if (isBiting && !isToss && hits < breakFree.heavyHits) return;
    wolf.dodgeTime = 0;
    if (isToss) {
      this.set(wolf, WOLF_STATE.flinch);
      wolf.isRunBite = false;
      wolf.holdTime = 0;
      wolf.isTossed = true;
      wolf.timer = this.toss(wolf, blow);
      return;
    }
    this.flinch(wolf);
    wolf.staggers = wolf.staggerTime > 0 ? wolf.staggers + 1 : 1;
    wolf.staggerTime = breakFree.within;
    if (wolf.staggers >= breakFree.cuts) wolf.timer = breakFree.stagger;
    wolf.speed = 0;
    wolf.shoveX = Math.sin(yaw) * shove;
    wolf.shoveZ = Math.cos(yaw) * shove;
  }

  public dodgeSwing(wolf: Wolf, distance: number): void {
    const { onFoot, onKuma, within } = this.config.breakFree.evade;
    const { state } = wolf.clock;
    const isClosing =
      state === WOLF_STATE.stalk ||
      state === WOLF_STATE.circle ||
      state === WOLF_STATE.rush;
    if (!isClosing || wolf.isOnKiro || distance > within) return;
    const size = wolf.pack.members.length;
    const chance = this.shield() ? onKuma : (onFoot[size - 1] ?? 0);
    if (Math.random() >= chance) return;
    const { x, z } = this.senses;
    this.breakFree(wolf, Math.atan2(x - wolf.x, z - wolf.z));
  }

  public toss(wolf: Wolf, { yaw, shove }: WolfBlow): number {
    const { time, rise, fallScale } = this.config.toss;
    wolf.speed = 0;
    wolf.yawVelocity = 0;
    wolf.desiredYaw = wolf.agent.yaw;
    wolf.headingX = Math.sin(wolf.agent.yaw);
    wolf.headingZ = Math.cos(wolf.agent.yaw);
    wolf.shoveX = Math.sin(yaw) * shove;
    wolf.shoveZ = Math.cos(yaw) * shove;
    wolf.airTime = time;
    wolf.airSpan = time;
    wolf.airRise = rise;
    const options = {
      loop: false,
      fade: 0.08,
      restart: true,
      timeScale: fallScale,
    };
    return this.play(wolf, 'Death', options, time * fallScale) / fallScale;
  }

  public drift(wolf: Wolf, delta: number): boolean {
    this.slide(wolf, delta);
    if (wolf.airTime <= 0) return false;
    const { landKeep } = this.config.toss;
    wolf.airTime = Math.max(0, wolf.airTime - delta);
    const share = wolf.airTime / wolf.airSpan;
    wolf.air = 4 * wolf.airRise * share * (1 - share);
    if (wolf.airTime > 0) return false;
    wolf.shoveX *= landKeep;
    wolf.shoveZ *= landKeep;
    return true;
  }

  public panic(wolf: Wolf): void {
    if (wolf.isTossed || wolf.pinTime > 0) return;
    wolf.prey = null;
    if (!this.pickRetreat(wolf)) {
      this.flinch(wolf);
      return;
    }
    wolf.isRunBite = false;
    wolf.holdTime = 0;
    wolf.angry = Math.max(wolf.angry, WolfBrain.PANIC_RUN);
    wolf.fleeTime = WolfBrain.PANIC_RUN;
    this.set(wolf, WOLF_STATE.retreat);
  }

  public goHome(wolf: Wolf, instant = false, lost = false): void {
    wolf.baitTime = lost ? this.config.baitTime : 0;
    wolf.isRunBite = false;
    wolf.isOnKiro = false;
    wolf.prey = null;
    wolf.shoreHold = 0;
    wolf.lostTime = 0;
    wolf.calm = 10;
    wolf.aware = 0;
    wolf.holdTime = 0;
    if (instant) {
      wolf.x = wolf.homeX;
      wolf.z = wolf.homeZ;
      wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
      wolf.agent.x = wolf.x;
      wolf.agent.z = wolf.z;
      wolf.speed = 0;
      this.heal(wolf);
      this.rest(wolf);
      return;
    }
    this.set(wolf, WOLF_STATE.return);
    wolf.rig?.play('LookAround', { loop: false, fade: 0.3 });
    if (this.isHoming) return;
    this.isHoming = true;
    for (const member of wolf.pack.members) {
      if (
        member !== wolf &&
        member.isShown &&
        WolfBrain.isHunting(member.clock.state) &&
        member.pinTime <= 0
      ) {
        this.goHome(member, false, lost);
      }
    }
    this.isHoming = false;
  }

  public heal(wolf: Wolf): void {
    if (wolf.hp < this.config.hp || wolf.isGrazed) wolf.generation++;
    wolf.isGrazed = false;
    wolf.kiroHits = 0;
    wolf.chips = 0;
    wolf.pinTime = 0;
    wolf.hp = this.config.hp;
    wolf.hasRetreated = false;
  }

  public faceTo(wolf: Wolf, yaw: number): void {
    wolf.desiredSpeed = 0;
    wolf.desiredYaw = yaw;
    wolf.isFacing = true;
  }

  public goTo(
    wolf: Wolf,
    goalX: number,
    goalZ: number,
    speed: number,
    delta: number,
    avoidInyo = true,
  ): number {
    const path = wolf.path;
    wolf.pathTime -= delta;
    const moved =
      (goalX - wolf.goalX) ** 2 + (goalZ - wolf.goalZ) ** 2 >
      WolfBrain.GOAL_MOVED;
    if (wolf.pathTime <= 0 || moved || wolf.pathIndex >= path.count) {
      this.paths.findPath(wolf.x, wolf.z, goalX, goalZ, wolf.region, path);
      wolf.pathIndex = 0;
      wolf.pathTime = this.config.repath * THREE.MathUtils.randFloat(0.8, 1.2);
      wolf.goalX = goalX;
      wolf.goalZ = goalZ;
      wolf.routeOk = path.reached;
    }
    if (path.count === 0) {
      wolf.routeOk = false;
      return 0;
    }
    const points = path.points;
    while (wolf.pathIndex < path.count - 1) {
      const i = wolf.pathIndex * 2;
      const currentX = points[i] ?? 0;
      const currentZ = points[i + 1] ?? 0;
      const nextX = points[i + 2] ?? 0;
      const nextZ = points[i + 3] ?? 0;
      if (
        (currentX - wolf.x) ** 2 + (currentZ - wolf.z) ** 2 <
          WolfBrain.WAYPOINT_REACHED ||
        ((this.frame + wolf.index) % WolfBrain.SKIP_EVERY === 0 &&
          this.grid.lineOfSight(wolf.x, wolf.z, nextX, nextZ, wolf.region))
      ) {
        wolf.pathIndex++;
      } else {
        break;
      }
    }
    const towardX = points[wolf.pathIndex * 2] ?? 0;
    const towardZ = points[wolf.pathIndex * 2 + 1] ?? 0;
    const endX = points[(path.count - 1) * 2] ?? 0;
    const endZ = points[(path.count - 1) * 2 + 1] ?? 0;
    const left = Math.hypot(endX - wolf.x, endZ - wolf.z);
    const arriving =
      left < WolfBrain.ARRIVE
        ? speed * Math.max(0.35, left / WolfBrain.ARRIVE)
        : speed;
    this.steerTo(wolf, towardX, towardZ, arriving, avoidInyo);
    return left;
  }

  public steerTo(
    wolf: Wolf,
    towardX: number,
    towardZ: number,
    speed: number,
    avoidInyo = true,
  ): void {
    const inyo = this.senses;
    const avoid = this.avoid;
    avoid.length = 0;
    if (inyo.isPresent && (avoidInyo || wolf.isOnKiro) && wolf.rig) {
      this.avoidInyo.x = inyo.x;
      this.avoidInyo.z = inyo.z;
      this.avoidInyo.radius =
        this.config.minGap * wolf.rig.sizeScale + this.config.avoidPadding;
      avoid.push(this.avoidInyo);
    }
    const companion = this.companion;
    if (
      companion?.isOut &&
      companion.body !== wolf &&
      (avoidInyo || !wolf.isOnKiro)
    ) {
      this.avoidKiro.x = companion.body.x;
      this.avoidKiro.z = companion.body.z;
      avoid.push(this.avoidKiro);
    }
    for (const prop of this.grid.propsNear(wolf.x, wolf.z)) avoid.push(prop);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
    wolf.desiredYaw = this.steering.steer(
      wolf.agent,
      towardX - wolf.x,
      towardZ - wolf.z,
      wolf.region,
      Math.max(wolf.speed, speed * 0.6),
      avoid.length > 0 ? avoid : null,
    );
    wolf.desiredSpeed = speed;
  }

  public engage(wolf: Wolf, distance: number): void {
    wolf.lostTime = 0;
    wolf.hasRetreated = false;
    wolf.aware = 1;
    wolf.attacks = 0;
    wolf.isOnKiro = false;
    this.followLead(wolf);
    const { pack } = wolf;
    const isLoud = this.leads(wolf) && pack.voiceTime <= 0;
    const night = this.senses.night > 0.6;
    this.stalk(
      wolf,
      isLoud &&
        distance > 9 &&
        (night ||
          Math.random() < this.config.roarChance * (0.6 + 0.8 * wolf.bold)),
    );
    if (
      isLoud &&
      pack.members.length > 1 &&
      !pack.isHunting &&
      distance > this.config.howlFrom
    )
      wolf.holdTime = this.speak(wolf, 'Howl', 0.3);
  }

  public growl(wolf: Wolf): number {
    this.set(wolf, WOLF_STATE.alert);
    wolf.isWalking = false;
    return this.speak(wolf, 'Roar', 0.2);
  }

  public rangeOf(
    wolf: Wolf,
  ): Pick<WildWolvesConfig, 'homeRadius' | 'leashRadius' | 'senseRadius'> {
    return wolf.pack.isSentry ? this.config.sentry : this.config;
  }

  public kiroBite(wolf: Wolf): boolean {
    const config = this.config;
    const rig = wolf.rig;
    if (
      !rig ||
      !WolfBrain.isAlive(wolf.clock.state) ||
      wolf.pinTime > 0 ||
      wolf.isTossed
    )
      return false;
    wolf.kiroHits++;
    wolf.lostTime = 0;
    wolf.calm = 0;
    wolf.aware = WolfBrain.AWARE_MAX;
    wolf.angry = Math.max(wolf.angry, 10);
    wolf.isGrazed = true;
    wolf.chips++;
    if (wolf.kiroHits >= config.kiroBites) {
      wolf.kiroHits = 0;
      this.set(wolf, WOLF_STATE.flinch);
      wolf.pinTime = config.kiroPin.time;
      wolf.timer = config.kiroPin.time;
      wolf.isRunBite = false;
      wolf.speed = 0;
      wolf.desiredSpeed = 0;
      wolf.holdTime = 0;
      wolf.dodgeTime = 0;
      rig.play('Flinch', {
        loop: true,
        fade: 0.08,
        restart: true,
        timeScale: config.kiroPin.struggle,
      });
      return true;
    }
    const { state } = wolf.clock;
    if (state !== WOLF_STATE.lunge && state !== WOLF_STATE.windup) {
      this.set(wolf, WOLF_STATE.flinch);
      wolf.isRunBite = false;
      wolf.speed *= 0.3;
      wolf.holdTime = 0;
      wolf.timer = this.play(
        wolf,
        'Flinch',
        { loop: false, fade: 0.08, restart: true },
        0.5,
      );
    }
    return false;
  }

  private wander(wolf: Wolf, delta: number, distance: number): void {
    this.sense(wolf, delta, distance);
    if (wolf.aware >= this.config.alertAt && this.mayNotice(wolf)) {
      this.alert(wolf);
      return;
    }
    const lead = this.lead(wolf.pack);
    if (lead && lead !== wolf && lead.isShown) {
      this.follow(wolf, lead, delta);
      return;
    }
    if (wolf.isWalking) {
      const point = wolf.patrol[wolf.patrolIndex];
      if (!point) {
        this.rest(wolf);
        return;
      }
      const left = this.goTo(
        wolf,
        point.x,
        point.z,
        this.config.walkSpeed * wolf.paceScale,
        delta,
      );
      if (left < 1.2 || wolf.stuckTime > 2.5) this.rest(wolf);
    } else {
      wolf.timer -= delta;
      if (wolf.timer <= 0) this.nextWaypoint(wolf);
    }
  }

  private stalkStep(
    wolf: Wolf,
    delta: number,
    distance: number,
    reach: boolean,
    toTarget: number,
  ): void {
    const config = this.config;
    const target = this.quarry;
    const rig = wolf.rig;
    if (!rig) return;
    if (
      reach &&
      distance < 11 &&
      this.awaySpeed(wolf, distance) > config.runBite.fleeSpeed &&
      this.mayAttack(wolf)
    ) {
      this.rush(wolf);
      return;
    }
    if (wolf.holdTime > 0) {
      wolf.holdTime -= delta;
      this.faceTo(wolf, toTarget);
      if (wolf.holdTime <= 0 && rig.currentName !== 'Walk')
        rig.play('Idle', { fade: 0.3 });
      return;
    }
    const { min, range } = config.circleRadius;
    const ring = min + range * 0.5 + 2;
    let goalX = target.x;
    let goalZ = target.z;
    if (distance < 18) {
      const at = Math.atan2(wolf.x - target.x, wolf.z - target.z);
      const want = target.facingSlow + wolf.flank * wolf.flankAngle;
      const angle =
        at + THREE.MathUtils.clamp(shortestAngle(at, want), -0.7, 0.7);
      const radius = Math.max(ring, Math.min(distance, ring + 4));
      goalX = target.x + Math.sin(angle) * radius;
      goalZ = target.z + Math.cos(angle) * radius;
    }
    const fleeing = target.speed > 4 && distance > 12;
    const speed =
      fleeing || distance > 24
        ? config.chaseSpeed
        : distance > 13
          ? rig.clipSpeed('Trot') * 0.8
          : this.isUnseen(wolf, distance)
            ? config.creepSpeed
            : config.stalkSpeed * (1 + config.temper.speed * (wolf.bold - 0.5));
    const left = this.goTo(wolf, goalX, goalZ, speed, delta, distance < 18);
    if (
      distance < ring + 1.5 ||
      (distance < 18 && left < 2) ||
      wolf.clock.elapsed > 10
    ) {
      this.circle(wolf);
    }
  }

  private circleStep(
    wolf: Wolf,
    delta: number,
    distance: number,
    reach: boolean,
    toTarget: number,
  ): void {
    const config = this.config;
    const target = this.quarry;
    const rig = wolf.rig;
    if (!rig) return;
    const fleeing =
      reach && this.awaySpeed(wolf, distance) > config.runBite.fleeSpeed;
    if (fleeing && wolf.clock.elapsed > 0.4 && this.mayAttack(wolf)) {
      this.rush(wolf);
      return;
    }
    if (distance > wolf.ringRadius + 7) {
      this.stalk(wolf);
      return;
    }
    if (wolf.holdTime > 0) {
      wolf.holdTime -= delta;
      this.faceTo(wolf, toTarget);
      wolf.timer -= delta;
      if (wolf.holdTime <= 0) rig.play('Circle', { fade: 0.25 });
      return;
    }
    wolf.ringGoalTime -= delta;
    if (wolf.ringGoalTime <= 0) {
      wolf.ringGoal = this.pickRing(wolf);
      wolf.ringGoalTime = THREE.MathUtils.randFloat(1.5, 3);
    }
    wolf.ringRadius +=
      (wolf.ringGoal - wolf.ringRadius) * Math.min(1, delta * 0.8);
    const around = Math.atan2(wolf.x - target.x, wolf.z - target.z);
    const crowd = this.crowdSide(wolf, around);
    if (crowd !== 0) wolf.circleDirection = -crowd;
    const angle = around + wolf.circleDirection * 0.75;
    const radius =
      distance + THREE.MathUtils.clamp(wolf.ringRadius - distance, -1.2, 1.2);
    this.steerTo(
      wolf,
      target.x + Math.sin(angle) * radius,
      target.z + Math.cos(angle) * radius,
      config.circleSpeed,
      false,
    );
    if (wolf.flipCooldown > 0) wolf.flipCooldown -= delta;
    if (
      (wolf.agent.clear < 0.35 || wolf.stuckTime > 0.5) &&
      !(wolf.flipCooldown > 0)
    ) {
      wolf.circleDirection *= -1;
      wolf.stuckTime = 0;
      wolf.flipCooldown = 2;
      wolf.holdTime = THREE.MathUtils.randFloat(0.35, 0.6);
      rig.play('Idle', { fade: 0.2 });
    }
    if (rig.currentName !== 'Circle') rig.play('Circle', { fade: 0.25 });
    rig.setTimeScale(
      THREE.MathUtils.clamp(wolf.speed / rig.clipSpeed('Circle'), 0.6, 1.4),
    );
    wolf.beatTime -= delta;
    if (wolf.beatTime <= 0) {
      wolf.beatTime = THREE.MathUtils.randFloat(1.2, 2.4);
      const roll = Math.random();
      const isPlaced = wolf.pack.members.length > 1 && crowd === 0;
      const pause = isPlaced ? config.watchChance : config.pauseChance;
      if (roll < pause) {
        wolf.holdTime = THREE.MathUtils.randFloat(0.7, 1.5);
        const isLoud =
          wolf.holdTime > 1.2 &&
          Math.random() < 0.35 &&
          wolf.pack.voiceTime <= 0;
        rig.play(isLoud ? 'Roar' : 'Idle', { loop: false, fade: 0.2 });
        if (isLoud) wolf.pack.voiceTime = wolf.holdTime;
      } else if (roll < pause + 0.12 && !(wolf.flipCooldown > 0)) {
        wolf.circleDirection *= -1;
        wolf.flipCooldown = 2;
        wolf.holdTime = THREE.MathUtils.randFloat(0.4, 0.7);
        rig.play('Idle', { fade: 0.2 });
      }
    }
    const away =
      -(
        target.facingX * (wolf.x - target.x) +
        target.facingZ * (wolf.z - target.z)
      ) / (distance || 1);
    wolf.timer -= delta * (away > 0.35 ? 2.2 : 1);
    if (wolf.timer <= 0 && reach) {
      if (this.mayAttack(wolf)) this.rush(wolf);
      else wolf.timer = THREE.MathUtils.randFloat(0.3, 0.8);
    }
  }

  private rushStep(wolf: Wolf, delta: number, distance: number): void {
    const config = this.config;
    const target = this.quarry;
    const runBite = config.runBite;
    const away = this.awaySpeed(wolf, distance);
    const fleeing = away > runBite.fleeSpeed;
    const speed = fleeing ? config.chaseSpeed : config.rushSpeed;
    const weave =
      wolf.aimTime > 0 && !fleeing && distance > config.lungeFrom + 3;
    const open =
      (weave || distance < config.lungeFrom + 1.5) &&
      this.grid.lineOfSight(wolf.x, wolf.z, target.x, target.z, wolf.region);
    if (weave && open) {
      const side = Math.sin(wolf.clock.elapsed * 6) * config.weave;
      this.steerTo(
        wolf,
        target.x + ((target.z - wolf.z) / distance) * side,
        target.z - ((target.x - wolf.x) / distance) * side,
        speed,
        false,
      );
      wolf.pathTime = 0;
    } else {
      this.goTo(wolf, target.x, target.z, speed, delta, false);
    }
    if (!this.mayAttack(wolf)) this.circle(wolf);
    else if (distance <= config.lungeFrom + 0.3 && open) {
      if (wolf.isFeint && !fleeing) this.backStep(wolf);
      else this.windup(wolf, fleeing, wolf.isCountering);
    } else if (wolf.clock.elapsed > (fleeing ? 7 : 4)) {
      this.circle(wolf);
    }
  }

  private windupStep(
    wolf: Wolf,
    delta: number,
    distance: number,
    reach: boolean,
    toTarget: number,
  ): void {
    const config = this.config;
    const target = this.quarry;
    wolf.timer -= delta;
    if (wolf.isRunBite) {
      this.steerTo(wolf, target.x, target.z, config.chaseSpeed, false);
      wolf.lungeYaw = toTarget;
      if (wolf.timer <= 0) {
        if (reach && distance < config.lungeFrom + 2.5)
          this.lunge(wolf, distance);
        else this.rush(wolf);
      }
      return;
    }
    if (wolf.timer > wolf.lockTime) wolf.lungeYaw = toTarget;
    this.faceTo(wolf, wolf.lungeYaw);
    if (wolf.isFake && wolf.timer <= wolf.lockTime) {
      wolf.isFake = false;
      wolf.isReRush = true;
      this.backStep(wolf);
    } else if (wolf.timer <= 0) {
      this.lunge(wolf, distance);
    }
  }

  private preyStep(
    wolf: Wolf,
    delta: number,
    distance: number,
    homeDistance: number,
  ): void {
    const config = this.config;
    const prey = wolf.prey;
    const rig = wolf.rig;
    if (!rig) return;
    this.sense(wolf, delta, distance, config.prey.senseChase);
    if (wolf.aware >= config.alertAt) {
      wolf.prey = null;
      this.alert(wolf);
      return;
    }
    if (
      !prey ||
      !this.prey.isLive(prey) ||
      wolf.clock.elapsed > config.prey.giveUp ||
      homeDistance > this.rangeOf(wolf).leashRadius
    ) {
      wolf.prey = null;
      wolf.hunger = 30;
      this.rest(wolf, 'LookAround');
      return;
    }
    const preyDistance = Math.hypot(prey.x - wolf.x, prey.z - wolf.z);
    const bolted = this.prey.isFleeing(prey);
    const speed =
      bolted || preyDistance < config.prey.fear * 0.6
        ? config.chaseSpeed
        : preyDistance > config.prey.stalkFrom
          ? rig.clipSpeed('Trot')
          : config.stalkSpeed * 0.6;
    this.goTo(wolf, prey.x, prey.z, speed, delta, false);
    if (preyDistance < config.prey.catch) {
      this.prey.killBy(prey);
      this.set(wolf, WOLF_STATE.eat);
      wolf.speed *= 0.3;
      wolf.timer = rollRange(config.prey.eatTime);
    }
  }

  private eatStep(wolf: Wolf, delta: number, distance: number): void {
    const config = this.config;
    const prey = wolf.prey;
    const rig = wolf.rig;
    if (!rig) return;
    this.sense(wolf, delta, distance, config.prey.senseEat);
    if (wolf.aware >= config.alertAt || !prey) {
      wolf.prey = null;
      wolf.hunger = rollRange(config.prey.cooldown) * 0.5;
      if (wolf.aware >= config.alertAt) this.alert(wolf);
      else this.rest(wolf);
      return;
    }
    if (
      wolf.clock.elapsed < 1.5 &&
      Math.hypot(prey.x - wolf.x, prey.z - wolf.z) > 1.1
    ) {
      this.steerTo(wolf, prey.x, prey.z, 1.4, false);
    } else if (wolf.speed < 0.25 && rig.currentName !== 'Eat') {
      rig.play('Eat', { fade: 0.4 });
    }
    wolf.timer -= delta;
    if (wolf.timer <= 0) {
      this.prey.consume(prey);
      wolf.prey = null;
      wolf.hunger = rollRange(config.prey.cooldown);
      this.rest(wolf, 'LookAround');
    }
  }

  private dodge(
    wolf: Wolf,
    delta: number,
    distance: number,
    reach: boolean,
    toInyo: number,
  ): boolean {
    const config = this.config;
    const inyo = this.senses;
    const rig = wolf.rig;
    if (!rig) return false;
    const { state } = wolf.clock;
    if (wolf.dodgeCooldown > 0) wolf.dodgeCooldown -= delta;
    wolf.aimTime = inyo.aimed(wolf) ? wolf.aimTime + delta : 0;
    if (
      inyo.shot &&
      state === WOLF_STATE.circle &&
      reach &&
      distance < 14 &&
      Math.random() < config.shotPunish
    ) {
      wolf.timer = Math.min(wolf.timer, THREE.MathUtils.randFloat(0.2, 0.45));
    }
    const canDodge =
      state === WOLF_STATE.stalk ||
      state === WOLF_STATE.circle ||
      state === WOLF_STATE.rush;
    if (
      inyo.impact &&
      state !== WOLF_STATE.lunge &&
      state !== WOLF_STATE.windup &&
      this.nearImpact(wolf, config.nearMiss.radius)
    ) {
      wolf.attacks += config.nearMiss.pressure;
      if (state === WOLF_STATE.circle) {
        wolf.timer = Math.min(wolf.timer, THREE.MathUtils.randFloat(0.3, 0.6));
      }
      if (canDodge && wolf.dodgeTime <= 0) {
        const side =
          (inyo.impactX - wolf.x) * Math.cos(toInyo) -
            (inyo.impactZ - wolf.z) * Math.sin(toInyo) >
          0
            ? -1
            : 1;
        this.startDodge(wolf, toInyo, side);
      }
    }
    if (
      canDodge &&
      wolf.dodgeTime <= 0 &&
      wolf.dodgeCooldown <= 0 &&
      wolf.aimTime > config.dodgeAimTime
    ) {
      wolf.dodgeCooldown = rollRange(config.dodgeCooldown);
      const chance =
        config.dodgeChance *
        (1 - config.slyDodge * 0.5 + config.slyDodge * wolf.sly);
      if (Math.random() < chance) {
        const side =
          Math.abs(shortestAngle(wolf.agent.yaw, toInyo + Math.PI * 0.5)) <
          Math.abs(shortestAngle(wolf.agent.yaw, toInyo - Math.PI * 0.5))
            ? 1
            : -1;
        this.startDodge(wolf, toInyo, side);
        wolf.dodgeCooldown = rollRange(config.dodgeCooldown);
      }
    }
    if (wolf.dodgeTime > 0) {
      wolf.dodgeTime -= delta;
      this.steerTo(
        wolf,
        wolf.x + Math.sin(wolf.dodgeYaw) * 4,
        wolf.z + Math.cos(wolf.dodgeYaw) * 4,
        config.dodgeSpeed,
        false,
      );
      wolf.turnScale = config.turn.dodgeScale;
      if (wolf.dodgeTime <= 0) {
        wolf.dodgeRest = config.dodgeRest.time;
        wolf.speed *= config.dodgeRest.keep;
        rig.play('Idle', { fade: 0.15 });
      }
      return true;
    }
    if (wolf.dodgeRest <= 0) return false;
    wolf.dodgeRest -= delta;
    if (!canDodge) return false;
    this.faceTo(wolf, toInyo);
    if (wolf.dodgeRest <= 0 && state !== WOLF_STATE.rush && reach)
      this.counter(wolf, config.counterChance.dodge);
    return true;
  }

  private startDodge(wolf: Wolf, toInyo: number, side: number): void {
    const config = this.config;
    wolf.dodgeYaw = toInyo + side * Math.PI * 0.5;
    if (
      !this.grid.walkable(
        wolf.x + Math.sin(wolf.dodgeYaw) * 2.5,
        wolf.z + Math.cos(wolf.dodgeYaw) * 2.5,
        wolf.region,
      )
    ) {
      wolf.dodgeYaw = toInyo - side * Math.PI * 0.5;
    }
    wolf.dodgeTime = config.dodgeTime;
    wolf.dodgeCooldown = rollRange(config.dodgeCooldown);
    wolf.circleDirection =
      shortestAngle(toInyo + Math.PI, wolf.dodgeYaw) > 0 ? 1 : -1;
    wolf.rig?.play('Trot', { fade: 0.08 });
  }

  private shore(wolf: Wolf, delta: number, toInyo: number): void {
    const config = this.config;
    const inyo = this.senses;
    if (wolf.clock.state !== WOLF_STATE.stalk) {
      this.set(wolf, WOLF_STATE.stalk);
      wolf.holdTime = 0;
    }
    if (wolf.shoreHold > 0) {
      wolf.shoreHold -= delta;
      this.faceTo(wolf, toInyo);
      if (wolf.shoreHold <= 0) {
        wolf.shoreSide = -wolf.shoreSide;
        wolf.shoreTime = 0;
        wolf.pathTime = 0;
      }
      return;
    }
    const goalX =
      inyo.x + Math.cos(toInyo) * config.shore.pace * wolf.shoreSide;
    const goalZ =
      inyo.z - Math.sin(toInyo) * config.shore.pace * wolf.shoreSide;
    const left = this.goTo(wolf, goalX, goalZ, config.stalkSpeed, delta, false);
    wolf.shoreTime += delta;
    if (left < 1.5 || wolf.stuckTime > 0.6 || wolf.shoreTime > 5) {
      wolf.stuckTime = 0;
      wolf.shoreHold = rollRange(config.shore.hold);
      if (Math.random() < 0.3 && wolf.pack.voiceTime <= 0)
        this.speak(wolf, 'Roar', 0.2);
      else wolf.rig?.play('Idle', { fade: 0.3 });
    }
  }

  private sense(wolf: Wolf, delta: number, distance: number, scale = 1): void {
    const config = this.config;
    const inyo = this.senses;
    const senseRadius =
      this.rangeOf(wolf).senseRadius *
      (1 + (config.night.sense - 1) * inyo.night);
    let gain = 0;
    if (
      inyo.isPresent &&
      inyo.region === wolf.region &&
      distance < senseRadius &&
      wolf.calm <= 0
    ) {
      const near = 1 - distance / senseRadius;
      gain =
        config.awareGain *
        near *
        near *
        2 *
        (1 + (config.night.gain - 1) * inyo.night);
      if (inyo.speed > 4.5) gain *= 1.8;
      else if (inyo.speed < 0.3) gain *= 0.55;
      const toX = (inyo.x - wolf.x) / (distance || 1);
      const toZ = (inyo.z - wolf.z) / (distance || 1);
      const inFront =
        Math.sin(wolf.agent.yaw) * toX + Math.cos(wolf.agent.yaw) * toZ > -0.25;
      if (!inFront) gain *= 0.45;
      if (distance > WolfBrain.NEAR_SIGHT) {
        if ((this.frame + wolf.index) % WolfBrain.SIGHT_EVERY === 0) {
          wolf.sees = this.grid.lineOfSight(
            wolf.x,
            wolf.z,
            inyo.x,
            inyo.z,
            wolf.region,
          );
        }
        if (!wolf.sees) gain *= config.sightBlocked;
      }
      gain *= scale;
      if (wolf.clock.state === WOLF_STATE.alert) gain *= 1.5;
      if (distance < config.sureNotice.within)
        gain = Math.max(gain, config.sureNotice.gain);
    }
    if (wolf.calm > 0) wolf.calm -= delta;
    wolf.aware = THREE.MathUtils.clamp(
      wolf.aware + (gain > 0 ? gain * delta : -config.awareDecay * delta),
      0,
      WolfBrain.AWARE_MAX,
    );
  }

  private counter(wolf: Wolf, chance: number): boolean {
    if (!this.mayAttack(wolf) || Math.random() >= chance) return false;
    this.rush(wolf);
    wolf.isFeint = false;
    return true;
  }

  private crowdSide(wolf: Wolf, around: number): number {
    const target = this.quarry;
    let count = 1;
    let nearest = Math.PI;
    for (const member of wolf.pack.members) {
      const { state } = member.clock;
      if (
        member === wolf ||
        !member.isShown ||
        member.isOnKiro !== wolf.isOnKiro ||
        (state !== WOLF_STATE.circle && state !== WOLF_STATE.stalk)
      )
        continue;
      count++;
      const side = shortestAngle(
        around,
        Math.atan2(member.x - target.x, member.z - target.z),
      );
      if (Math.abs(side) < Math.abs(nearest)) nearest = side;
    }
    const wanted = Math.min(
      this.config.pack.spread,
      ((Math.PI * 2) / count) * WolfBrain.SPREAD_SLACK,
    );
    if (count === 1 || Math.abs(nearest) >= wanted) return 0;
    return nearest < 0 ? -1 : 1;
  }

  private isUnseen(wolf: Wolf, distance: number): boolean {
    const target = this.quarry;
    const ahead =
      target.facingX * (wolf.x - target.x) +
      target.facingZ * (wolf.z - target.z);
    return (
      target.speed < WolfBrain.CREEP_UNTIL &&
      ahead < distance * WolfBrain.SIDE_SIGHT
    );
  }

  private mayAttack(wolf: Wolf): boolean {
    const pack = wolf.pack;
    if (pack.members.length < 2) return true;
    if (wolf.isOnKiro) return !pack.kiroAttacker || pack.kiroAttacker === wolf;
    let alive = 0;
    let attacking = 0;
    let isShared = false;
    for (const { clock, isShown, isOnKiro } of pack.members) {
      if (!isShown || !WolfBrain.isAlive(clock.state)) continue;
      alive++;
      isShared ||= isOnKiro;
      if (
        WolfBrain.isAttacking(clock.state) &&
        !isOnKiro &&
        clock !== wolf.clock
      )
        attacking++;
    }
    if (isShared && attacking > 0) return false;
    if (pack.attacker === wolf) return true;
    const isFull = attacking >= (this.config.pack.attackers[alive - 1] ?? 1);
    return !isFull && (attacking > 0 || pack.attackGap <= 0);
  }

  private follow(wolf: Wolf, lead: Wolf, delta: number): void {
    const config = this.config;
    const offset = config.pack.offset;
    const side = wolf.mate % 2 ? 1 : -1;
    const back = offset * (wolf.mate > 1 ? 1.3 : 0.8);
    const sin = Math.sin(lead.agent.yaw);
    const cos = Math.cos(lead.agent.yaw);
    const goalX = lead.x - sin * back + cos * side * offset * 0.8;
    const goalZ = lead.z - cos * back - sin * side * offset * 0.8;
    const distance = Math.hypot(goalX - wolf.x, goalZ - wolf.z);
    if (distance > 1.4 || lead.speed > 0.3) {
      const speed = THREE.MathUtils.clamp(
        lead.speed + (distance - 1) * 0.9,
        0,
        config.chaseSpeed * 0.75,
      );
      if (speed < 0.3 && distance < 2) wolf.desiredSpeed = 0;
      else this.goTo(wolf, goalX, goalZ, speed, delta);
    } else if (Math.abs(shortestAngle(wolf.agent.yaw, lead.agent.yaw)) > 1.3) {
      this.faceTo(wolf, lead.agent.yaw + side * 0.5);
    }
  }

  private tryPrey(wolf: Wolf): boolean {
    const config = this.config;
    if (wolf.hunger > 0 || !wolf.isShown || wolf.aware > 0.05) return false;
    if (this.lead(wolf.pack) !== wolf) return false;
    const inyo = this.senses;
    if (
      inyo.isPresent &&
      Math.hypot(inyo.x - wolf.x, inyo.z - wolf.z) < config.prey.inyoFar
    ) {
      return false;
    }
    const prey = this.prey.nearestLive(
      wolf.x,
      wolf.z,
      config.prey.range,
      wolf.region,
    );
    if (
      !prey ||
      Math.hypot(prey.x - wolf.homeX, prey.z - wolf.homeZ) >
        this.rangeOf(wolf).leashRadius * 0.9
    ) {
      wolf.hunger = 20;
      return false;
    }
    wolf.prey = prey;
    this.set(wolf, WOLF_STATE.prey);
    wolf.isWalking = false;
    return true;
  }

  private nextWaypoint(wolf: Wolf): void {
    if (this.tryPrey(wolf)) return;
    if (wolf.patrol.length === 0) {
      wolf.timer = 2;
      return;
    }
    wolf.patrolIndex =
      (wolf.patrolIndex + (Math.random() < 0.25 ? 2 : 1)) % wolf.patrol.length;
    wolf.isWalking = true;
    wolf.paceScale =
      Math.random() < 0.2 ? 1.8 : THREE.MathUtils.randFloat(0.85, 1.1);
    wolf.pathTime = 0;
    wolf.stuckTime = 0;
  }

  private alert(wolf: Wolf): void {
    this.set(wolf, WOLF_STATE.alert);
    wolf.isWalking = false;
    this.followLead(wolf);
    const clip = this.leads(wolf) ? 'Notice' : 'LookAround';
    wolf.timer = this.play(wolf, clip, { loop: false, fade: 0.2 }, 0.8);
  }

  private followLead(wolf: Wolf): void {
    const { pack } = wolf;
    if (pack.leader && WolfBrain.canLead(pack.leader)) return;
    pack.leader = wolf;
    const { notice } = this.config.pack;
    for (const member of pack.members)
      if (member !== wolf)
        member.noticeTime =
          rollRange(notice) + (this.placeOf(member) - 1) * notice.each;
  }

  private leads(wolf: Wolf): boolean {
    return wolf.pack.leader === wolf;
  }

  private placeOf(wolf: Wolf): number {
    const { leader, members } = wolf.pack;
    if (wolf === leader) return 0;
    const followers = members.filter(
      (member) =>
        member !== leader &&
        member.isShown &&
        WolfBrain.isAlive(member.clock.state),
    );
    return Math.max(0, followers.indexOf(wolf)) + 1;
  }

  private mayNotice(wolf: Wolf): boolean {
    const { leader } = wolf.pack;
    const hasLeader = leader !== null && WolfBrain.canLead(leader);
    return !hasLeader || leader === wolf || wolf.noticeTime <= 0;
  }

  private hasLooked(wolf: Wolf): boolean {
    return this.leads(wolf) || wolf.clock.elapsed >= this.config.pack.look;
  }

  private pickApproach(wolf: Wolf): void {
    const { stalkFlank, pack } = this.config;
    const { leader, members } = wolf.pack;
    wolf.flank = Math.random() < 0.5 ? -1 : 1;
    if (members.length < 2) {
      wolf.flankAngle = rollRange(stalkFlank);
      return;
    }
    const { approach } = pack;
    const place = this.placeOf(wolf);
    if (place === 0) wolf.flankAngle = rollRange(approach.leader);
    else if (place === 1) {
      wolf.flank = -(leader?.flank ?? wolf.flank);
      wolf.flankAngle = rollRange(approach.second);
    } else {
      wolf.flank = place % 2 === 0 ? 1 : -1;
      wolf.flankAngle = rollRange(approach.others);
    }
  }

  private pickRing(wolf: Wolf): number {
    const { circleRadius, temper } = this.config;
    return rollRange(circleRadius) + temper.ring * (0.5 - wolf.bold);
  }

  private speak(wolf: Wolf, clip: 'Roar' | 'Howl', fade: number): number {
    const time = this.play(wolf, clip, { loop: false, fade }, 1);
    wolf.pack.voiceTime = time;
    return time;
  }

  private circle(wolf: Wolf): void {
    const config = this.config;
    const target = this.quarry;
    this.set(wolf, WOLF_STATE.circle);
    const pressure = Math.min(
      config.pressure.max,
      wolf.attacks * config.pressure.perAttack,
    );
    wolf.timer =
      rollRange(config.circleTime) *
      (1 + config.boldRange * (0.5 - wolf.bold)) *
      (1 - pressure);
    wolf.beatTime = THREE.MathUtils.randFloat(0.8, 1.8);
    wolf.holdTime = 0;
    const { min, range } = config.circleRadius;
    wolf.ringRadius = THREE.MathUtils.clamp(
      Math.hypot(wolf.x - target.x, wolf.z - target.z),
      min,
      min + range,
    );
    wolf.ringGoal = this.pickRing(wolf);
    wolf.isDoubled = false;
    wolf.ringGoalTime = THREE.MathUtils.randFloat(1.5, 3);
    if (Math.random() < 0.35) wolf.circleDirection *= -1;
  }

  private static canLead({ clock, isShown }: Wolf): boolean {
    const { state } = clock;
    return (
      isShown && (state === WOLF_STATE.alert || WolfBrain.isHunting(state))
    );
  }

  private static canCounter(state: WolfState): boolean {
    return (
      state === WOLF_STATE.rush ||
      state === WOLF_STATE.windup ||
      state === WOLF_STATE.lunge
    );
  }

  private rush(wolf: Wolf): void {
    if (wolf.isOnKiro) wolf.pack.kiroAttacker = wolf;
    else wolf.pack.attacker = wolf;
    this.set(wolf, WOLF_STATE.rush);
    wolf.isRunBite = false;
    const { feintChance, slyFeint } = this.config;
    wolf.isFeint = Math.random() < feintChance + slyFeint * wolf.sly;
  }

  private windup(wolf: Wolf, isRun = false, isQuick = false): void {
    const config = this.config;
    const rig = wolf.rig;
    if (!rig) return;
    this.set(wolf, WOLF_STATE.windup);
    wolf.isRunBite = isRun;
    wolf.lungeYaw = wolf.agent.yaw;
    wolf.isFake = false;
    wolf.lockTime = isQuick ? 0.2 : 0.35;
    if (isRun) {
      wolf.timer = config.runBite.tell;
      return;
    }
    wolf.speed = 0;
    if (isQuick) {
      const duration =
        rig.play('AttackStart', { loop: false, fade: 0.1, restart: true }) ||
        1.2;
      const scale = duration / config.quickTell;
      rig.setTimeScale(scale);
      wolf.timer = duration / scale;
      return;
    }
    wolf.isFake =
      Math.random() < config.fakeWindup + config.slyFeint * 0.5 * wolf.sly;
    const scale = config.windupSpeed * rollRange(config.windupJitter);
    wolf.timer =
      (rig.play('AttackStart', { loop: false, fade: 0.15, timeScale: scale }) ||
        1.2) / scale;
  }

  private lunge(wolf: Wolf, distance: number): void {
    const config = this.config;
    const rig = wolf.rig;
    if (!rig) return;
    const target = this.quarry;
    const duration =
      rig.play('AttackLunge', { loop: false, fade: 0.05 }) || 0.25;
    const head = rig.headForward;
    let max = config.lungeMax * rig.sizeScale;
    let reach = distance;
    if (wolf.isRunBite) {
      const aheadX = target.x + target.velocityX * duration;
      const aheadZ = target.z + target.velocityZ * duration;
      wolf.lungeYaw = Math.atan2(aheadX - wolf.x, aheadZ - wolf.z);
      reach = Math.hypot(aheadX - wolf.x, aheadZ - wolf.z);
      max *= config.runBite.lungeScale;
    }
    const travel = THREE.MathUtils.clamp(reach - head, 0.4, max);
    this.set(wolf, WOLF_STATE.lunge);
    wolf.isRunBite = false;
    wolf.attacks++;
    wolf.timer = duration;
    wolf.lungeSpeed = travel / duration;
    wolf.speed = wolf.lungeSpeed;
  }

  private breakFree(wolf: Wolf, toTarget: number): void {
    const { time, speed, rise } = this.config.breakFree;
    this.set(wolf, WOLF_STATE.backstep);
    wolf.staggers = 0;
    wolf.isCountering = true;
    wolf.speed = 0;
    wolf.timer = time;
    wolf.airTime = time;
    wolf.airSpan = time;
    wolf.airRise = rise;
    wolf.shoveX = -Math.sin(toTarget) * speed;
    wolf.shoveZ = -Math.cos(toTarget) * speed;
    const duration = this.play(
      wolf,
      'BackStep',
      { loop: false, fade: 0.06 },
      time,
    );
    wolf.rig?.setTimeScale(duration / time);
  }

  private backStep(wolf: Wolf): void {
    this.set(wolf, WOLF_STATE.backstep);
    wolf.speed = 0;
    wolf.timer = this.play(wolf, 'BackStep', { loop: false, fade: 0.1 }, 0.8);
  }

  private bite(wolf: Wolf): boolean {
    const config = this.config;
    const target = this.quarry;
    const rig = wolf.rig;
    if (!rig || !target.isReachable || target.region !== wolf.region)
      return false;
    const head = rig.headForward;
    const muzzleX = wolf.x + Math.sin(wolf.agent.yaw) * head;
    const muzzleZ = wolf.z + Math.cos(wolf.agent.yaw) * head;
    const holder = wolf.isOnKiro ? this.lure?.kuma : null;
    const shield = holder?.shield ?? (wolf.isOnKiro ? null : this.shield());
    const reach =
      config.hitReach +
      (wolf.isOnKiro ? config.kiroReach + (holder?.shield.gap ?? 0) : 0);
    const { x, z } = shield
      ? this.coreNear(muzzleX, muzzleZ, shield, holder ?? this.senses)
      : target;
    if ((muzzleX - x) ** 2 + (muzzleZ - z) ** 2 > reach * reach) return false;
    if (holder) return holder.shield.takeBite();
    if (wolf.isOnKiro)
      return this.companion?.takeBite(config.kiroDamage) ?? false;
    if (shield?.takeBite()) {
      this.bites();
      return true;
    }
    if (!this.target.takeHit(config.damage, wolf.x, wolf.z)) return false;
    this.bites();
    return true;
  }

  private pickRetreat(wolf: Wolf): boolean {
    const config = this.config;
    const inyo = this.senses;
    const base = Math.atan2(wolf.x - inyo.x, wolf.z - inyo.z);
    const distance = Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z);
    for (let k = 0; k < 8; k++) {
      const angle =
        base + (k === 0 ? 0 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45);
      const radius = Math.max(rollRange(config.retreatDistance), distance + 10);
      if (
        !this.grid.nearestWalkable(
          inyo.x + Math.sin(angle) * radius,
          inyo.z + Math.cos(angle) * radius,
          wolf.region,
          this.point,
          5,
        )
      ) {
        continue;
      }
      if (
        Math.hypot(this.point.x - wolf.homeX, this.point.z - wolf.homeZ) >
        this.rangeOf(wolf).leashRadius * 0.9
      ) {
        continue;
      }
      wolf.retreatX = this.point.x;
      wolf.retreatZ = this.point.z;
      return true;
    }
    return false;
  }

  private awaySpeed(wolf: Wolf, distance: number): number {
    const target = this.quarry;
    return (
      (target.velocityX * (target.x - wolf.x) +
        target.velocityZ * (target.z - wolf.z)) /
      (distance || 1)
    );
  }

  private nearImpact(wolf: Wolf, radius: number): boolean {
    const inyo = this.senses;
    return (
      (inyo.impactX - wolf.x) ** 2 + (inyo.impactZ - wolf.z) ** 2 <
      radius * radius
    );
  }

  private play(
    wolf: Wolf,
    name: string,
    options: WolfPlayOptions,
    fallback: number,
  ): number {
    const duration = wolf.rig?.play(name, options) ?? 0;
    return duration > 0 ? duration : fallback;
  }

  private slide(wolf: Wolf, delta: number): void {
    if (Math.hypot(wolf.shoveX, wolf.shoveZ) < WolfBrain.SHOVE_END) return;
    const nextX = wolf.x + wolf.shoveX * delta;
    const nextZ = wolf.z + wolf.shoveZ * delta;
    if (this.grid.canStep(wolf.x, wolf.z, nextX, nextZ, wolf.region)) {
      wolf.x = nextX;
      wolf.z = nextZ;
    }
    if (wolf.airTime > 0) return;
    const share = Math.exp(-this.config.shoveEase * delta);
    wolf.shoveX *= share;
    wolf.shoveZ *= share;
  }

  private pushLimit(wolf: Wolf, moved: number, delta: number): number {
    if (wolf !== this.companion?.body) return Infinity;
    return Math.max(moved, WolfBrain.PASS_SPEED * delta);
  }

  private apart(
    wolf: Wolf,
    other: { readonly x: number; readonly z: number },
    gap: number,
  ): void {
    const awayX = wolf.x - other.x;
    const awayZ = wolf.z - other.z;
    const squared = awayX * awayX + awayZ * awayZ;
    if (squared >= gap * gap || squared <= 1e-6) return;
    const scale = 1 + (gap / Math.sqrt(squared) - 1) * 0.5;
    const nextX = other.x + awayX * scale;
    const nextZ = other.z + awayZ * scale;
    if (this.grid.canStep(wolf.x, wolf.z, nextX, nextZ, wolf.region)) {
      wolf.x = nextX;
      wolf.z = nextZ;
    }
  }

  private move(wolf: Wolf, speed: number, yaw: number, delta: number): void {
    wolf.isBlocked = false;
    if (Math.abs(speed) < 1e-3) {
      wolf.velocityX = 0;
      wolf.velocityZ = 0;
      return;
    }
    const grid = this.grid;
    const velocityX = Math.sin(yaw) * speed;
    const velocityZ = Math.cos(yaw) * speed;
    const stepX = velocityX * delta;
    const stepZ = velocityZ * delta;
    let ok = false;
    if (
      grid.canStep(wolf.x, wolf.z, wolf.x + stepX, wolf.z + stepZ, wolf.region)
    ) {
      wolf.x += stepX;
      wolf.z += stepZ;
      ok = true;
    } else if (
      Math.abs(stepX) > Math.abs(stepZ) * 0.2 &&
      grid.canStep(wolf.x, wolf.z, wolf.x + stepX, wolf.z, wolf.region)
    ) {
      wolf.x += stepX;
      ok = true;
    } else if (
      Math.abs(stepZ) > Math.abs(stepX) * 0.2 &&
      grid.canStep(wolf.x, wolf.z, wolf.x, wolf.z + stepZ, wolf.region)
    ) {
      wolf.z += stepZ;
      ok = true;
    }
    if (!ok) ok = this.graze(wolf, speed * delta, yaw);
    if (ok) {
      wolf.velocityX = velocityX;
      wolf.velocityZ = velocityZ;
    } else {
      wolf.isBlocked = true;
      wolf.speed *= 0.5;
      wolf.velocityX = 0;
      wolf.velocityZ = 0;
    }
  }

  private graze(wolf: Wolf, length: number, yaw: number): boolean {
    for (const angle of WolfBrain.GRAZE_ANGLES) {
      const stepX = Math.sin(yaw + angle) * length;
      const stepZ = Math.cos(yaw + angle) * length;
      if (
        this.grid.canStep(
          wolf.x,
          wolf.z,
          wolf.x + stepX,
          wolf.z + stepZ,
          wolf.region,
        )
      ) {
        wolf.x += stepX;
        wolf.z += stepZ;
        return true;
      }
    }
    return false;
  }

  private locomote(wolf: Wolf): void {
    const rig = wolf.rig;
    if (!rig) return;
    if (wolf.clock.state === WOLF_STATE.circle && wolf.holdTime <= 0) return;
    const speed = wolf.speed;
    const name = rig.currentName;
    if (speed < 0.25) {
      if (
        name === 'Walk' ||
        name === 'Trot' ||
        name === 'Run' ||
        name === 'Circle'
      ) {
        rig.play('Idle', { fade: 0.3 });
      }
      return;
    }
    const walk = rig.clipSpeed('Walk');
    const trot = rig.clipSpeed('Trot');
    const run = rig.clipSpeed('Run');
    const gait =
      speed < (walk + trot) * 0.5
        ? 'Walk'
        : speed < (trot + run) * 0.45
          ? 'Trot'
          : 'Run';
    rig.play(gait, { fade: 0.25 });
    rig.setTimeScale(
      THREE.MathUtils.clamp(speed / rig.clipSpeed(gait), 0.55, 1.6),
    );
  }

  private turnInPlace(wolf: Wolf, offset: number): void {
    const rig = wolf.rig;
    if (!rig) return;
    const name = rig.currentName;
    const busy =
      name === 'Notice' ||
      name === 'Roar' ||
      name === 'Flinch' ||
      name.startsWith('Attack') ||
      name === 'BackStep';
    if (busy) return;
    if (Math.abs(offset) > 0.5) {
      rig.play('Walk', { fade: 0.2 });
      rig.setTimeScale(0.6);
    } else if (
      name === 'Walk' ||
      name === 'Trot' ||
      name === 'Run' ||
      name === 'Circle'
    ) {
      rig.play('Idle', { fade: 0.3 });
    }
  }

  private pickTarget(wolf: Wolf): void {
    const isPulled = this.lure?.isPulled(wolf) ?? false;
    const { state } = wolf.clock;
    const isBiting = state === WOLF_STATE.windup || state === WOLF_STATE.lunge;
    if (isPulled !== wolf.isOnKiro && !isBiting) this.retarget(wolf, isPulled);
  }

  private retarget(wolf: Wolf, onKiro: boolean): void {
    wolf.isOnKiro = onKiro;
    wolf.lostTime = 0;
    const { state } = wolf.clock;
    if (
      state === WOLF_STATE.stalk ||
      state === WOLF_STATE.circle ||
      state === WOLF_STATE.rush
    ) {
      this.quarry = onKiro ? this.kiro : this.senses;
      this.circle(wolf);
    }
  }

  private getUp(wolf: Wolf, delta: number): void {
    wolf.desiredYaw = wolf.agent.yaw;
    wolf.timer -= delta;
    if (wolf.timer > 0) return;
    if (wolf.rig?.currentName === 'Standup') {
      this.circle(wolf);
      return;
    }
    const { standScale } = this.config.toss;
    const options = { loop: false, fade: 0.1, timeScale: standScale };
    wolf.timer = this.play(wolf, 'Standup', options, 1) / standScale;
  }

  private pinned(wolf: Wolf, delta: number): void {
    const config = this.config;
    const kiro = this.kiro;
    wolf.speed = 0;
    wolf.desiredSpeed = 0;
    wolf.pinTime -= delta;
    wolf.timer = wolf.pinTime;
    if (wolf.pinTime > 0) return;
    wolf.pinTime = 0;
    const companion = this.companion;
    if (
      companion &&
      kiro.isPresent &&
      Math.hypot(kiro.x - wolf.x, kiro.z - wolf.z) < WolfBrain.TEAR_FREE_REACH
    ) {
      companion.takeBite(config.kiroPin.breakBite);
    }
    wolf.hasRetreated = true;
    if (companion && kiro.isReachable) {
      wolf.isOnKiro = true;
      wolf.lostTime = 0;
      this.quarry = kiro;
    }
    this.speak(wolf, 'Roar', 0.1);
    this.circle(wolf);
  }
}
