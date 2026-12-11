import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { WOLF_STATE, WOLVES } from '../../../Config/wolves';
import type {
  KiroAsk,
  KiroEvents,
  KiroFight,
  KiroFightStep,
  KiroOrder,
} from '../../../Types/kiro';
import type { Wolf, WolfSenses, WolfTarget } from '../../../Types/wolves';
import type EventEmitter from '../../Core/EventEmitter';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import { rollRange } from '../../Utils/random';
import type WildWolves from '../Wolves/WildWolves';
import KiroMotion from './KiroMotion';

export default class KiroDefence {
  private static readonly PIN_HOLD = 8; // 1/s he eases onto the pinned wolf's neck
  private static readonly RUSH_TIME = 3; // s running in before he circles again
  private static readonly FLIP_CHANCE = 0.4; // after a backstep, circling the other way

  private readonly motion: KiroMotion;
  private readonly wolves: WildWolves;
  private readonly target: WolfTarget;
  private readonly events: EventEmitter<KiroEvents>;
  private ask: KiroAsk | null;
  private order: KiroOrder | null;
  private orderPack: object | null;
  private calmTime: number; // s without a threat
  private guardCooldown: number; // s

  public threat: Wolf | null; // the wild wolf he watches
  public fight: KiroFight | null;

  public constructor(
    motion: KiroMotion,
    wolves: WildWolves,
    target: WolfTarget,
    events: EventEmitter<KiroEvents>,
  ) {
    this.motion = motion;
    this.wolves = wolves;
    this.target = target;
    this.events = events;
    this.ask = null;
    this.order = null;
    this.orderPack = null;
    this.calmTime = 0;
    this.guardCooldown = 0;
    this.threat = null;
    this.fight = null;
  }

  public get isAwaitingOrder(): boolean {
    return this.ask?.isPut ?? false;
  }

  public get isAsking(): boolean {
    return this.ask !== null;
  }

  public get orderName(): KiroOrder | null {
    return this.order;
  }

  public answer(order: KiroOrder): void {
    this.ask = null;
    this.order = order;
    if (!this.orderPack && this.threat) this.orderPack = this.threat.pack;
    if (order === 'sic' && !this.fight)
      this.motion.rig.play('Roar', { loop: false, fade: 0.15 });
  }

  public sense(
    inyo: Readonly<WolfSenses>,
    delta: number,
    canAsk: boolean,
  ): void {
    const body = this.motion.body;
    const threat = this.wolves.threat(body.x, body.z);
    this.threat =
      threat && this.motion.distanceTo(threat.x, threat.z) < KIRO.watchRadius
        ? threat
        : null;
    if (this.guardCooldown > 0) this.guardCooldown -= delta;
    this.tickAsk(inyo, delta, canAsk);
  }

  public glance(inyo: Readonly<WolfSenses>): void {
    const ask = this.ask;
    const { glance } = KIRO.ask;
    if (
      ask &&
      !this.fight &&
      ask.time >= glance.min &&
      ask.time < glance.min + glance.range
    )
      this.motion.look = this.motion.yawTo(inyo.x, inyo.z);
  }

  public drop(): void {
    this.fight = null;
  }

  public hurt(duration: number): boolean {
    if (!this.fight) return false;
    this.set(this.fight, 'hurt', duration);
    return true;
  }

  public update(inyo: Readonly<WolfSenses>, delta: number): boolean {
    const { defend, guard } = KIRO;
    const wolves = this.wolves;
    const motion = this.motion;
    const isSic = this.order === 'sic' && !!this.orderPack;
    let fight = this.fight;
    if (fight) {
      if (fight.isGuard && isSic && fight.wolf.pack === this.orderPack)
        fight.isGuard = false;
      const wolf = fight.wolf;
      const on = fight.isGuard ? wolves.isHunting(wolf) : wolves.isThreat(wolf);
      const far = fight.isGuard
        ? Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z) > guard.leash
        : motion.distanceTo(inyo.x, inyo.z) > defend.leash;
      if (!on || far) {
        this.end(fight.isGuard);
        return false;
      }
      this.tick(fight, delta);
      return true;
    }
    if (!inyo.isPresent || this.guardCooldown > 0) return false;
    const sent = isSic ? this.nearestSent(inyo) : null;
    const chosen = sent ?? this.committed(inyo);
    if (!chosen) return false;
    const isGuard = !sent;
    fight = {
      wolf: chosen,
      step: isGuard ? 'rush' : 'close',
      time: 0,
      duration: 0,
      direction: Math.random() < 0.5 ? -1 : 1,
      yaw: motion.body.agent.yaw,
      isGuard,
      pinX: 0,
      pinZ: 0,
    };
    this.fight = fight;
    motion.isMoving = false;
    if (!motion.getUp()) this.tick(fight, delta);
    return true;
  }

  private nearestSent(inyo: Readonly<WolfSenses>): Wolf | null {
    const motion = this.motion;
    let chosen: Wolf | null = null;
    let best = Infinity;
    for (const wolf of this.wolves.onScreen) {
      if (
        wolf.pack !== this.orderPack ||
        !this.wolves.isThreat(wolf) ||
        wolf.region !== motion.body.region ||
        Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z) > KIRO.defend.radius
      )
        continue;
      const distance = motion.distanceTo(wolf.x, wolf.z);
      if (distance < best) {
        best = distance;
        chosen = wolf;
      }
    }
    return chosen;
  }

  private committed(inyo: Readonly<WolfSenses>): Wolf | null {
    const { guard } = KIRO;
    const motion = this.motion;
    for (const wolf of this.wolves.onScreen) {
      if (!this.wolves.isHunting(wolf) || wolf.region !== motion.body.region)
        continue;
      const { state } = wolf.clock;
      if (
        state !== WOLF_STATE.rush &&
        state !== WOLF_STATE.windup &&
        state !== WOLF_STATE.lunge
      )
        continue;
      const tooFar = wolf.isOnKiro
        ? motion.distanceTo(wolf.x, wolf.z) > guard.kiroNear
        : Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z) > guard.near;
      if (!tooFar) return wolf;
    }
    return null;
  }

  private end(isGuard: boolean): void {
    this.fight = null;
    this.motion.idleTime = 0;
    if (isGuard) this.guardCooldown = KIRO.guard.cooldown;
    this.motion.rig.play('Idle', { fade: 0.3 });
  }

  private tickAsk(
    inyo: Readonly<WolfSenses>,
    delta: number,
    canAsk: boolean,
  ): void {
    const config = KIRO.ask;
    const threat = this.threat;
    if (threat) this.calmTime = 0;
    else if ((this.calmTime += delta) > config.calm) {
      this.order = null;
      this.orderPack = null;
    }
    const pack = threat?.pack ?? null;
    if (this.ask && this.ask.pack !== pack) this.ask = null;
    if (!threat || !pack) return;
    if (!this.ask && this.orderPack !== pack) {
      const can =
        canAsk &&
        inyo.isPresent &&
        inyo.isReachable &&
        !this.target.isInBoat &&
        threat.region === inyo.region &&
        this.motion.distanceTo(inyo.x, inyo.z) < config.near;
      if (!can) return;
      this.ask = { pack, time: 0, isPut: false };
      this.orderPack = pack;
      this.order = null;
    }
    const ask = this.ask;
    if (!ask) return;
    ask.time += delta;
    if (ask.time < config.at || ask.isPut) return;
    ask.isPut = true;
    this.events.emit('asked', this.wolves.liveCount(threat.pack) > 1);
  }

  private set(fight: KiroFight, step: KiroFightStep, duration = 0): void {
    fight.step = step;
    fight.time = 0;
    fight.duration = duration;
  }

  private backOff(fight: KiroFight): void {
    this.set(
      fight,
      'back',
      this.motion.rig.play('BackStep', { loop: false, fade: 0.1 }) || 0.8,
    );
  }

  private circle(fight: KiroFight): void {
    this.set(fight, 'circle', rollRange(KIRO.defend.circleTime));
  }

  private tick(fight: KiroFight, delta: number): void {
    const config = KIRO.defend;
    const motion = this.motion;
    const { body, rig } = motion;
    const wolf = fight.wolf;
    const { clamp } = THREE.MathUtils;
    const distance = motion.distanceTo(wolf.x, wolf.z);
    const toWolf = Math.atan2(wolf.x - body.x, wolf.z - body.z);
    fight.time += delta;
    body.desiredSpeed = 0;
    body.isFacing = false;
    body.holdTime = 0;
    enterState(body.clock, KiroMotion.OWN_CLIP);
    motion.idleTime = 0;
    switch (fight.step) {
      case 'close':
        this.runAt(wolf, delta);
        if (distance < config.ring + 1) this.circle(fight);
        break;
      case 'circle': {
        const angle =
          Math.atan2(body.x - wolf.x, body.z - wolf.z) + fight.direction * 0.75;
        const radius = distance + clamp(config.ring - distance, -1.2, 1.2);
        motion.brain.steerTo(
          body,
          wolf.x + Math.sin(angle) * radius,
          wolf.z + Math.cos(angle) * radius,
          config.circleSpeed,
          false,
        );
        rig.play('Circle', { fade: 0.25 });
        rig.setTimeScale(clamp(body.speed / rig.clipSpeed('Circle'), 0.6, 1.4));
        if (body.agent.clear < 0.35 || body.stuckTime > 0.5)
          fight.direction = -fight.direction;
        if (distance > config.ring + 6) this.set(fight, 'close');
        else if (fight.time > fight.duration) this.set(fight, 'rush');
        break;
      }
      case 'rush':
        this.runAt(wolf, delta);
        if (distance <= config.lungeFrom) {
          body.speed = 0;
          fight.yaw = toWolf;
          const windup = rig.play('AttackStart', {
            loop: false,
            fade: 0.15,
            timeScale: config.windupSpeed,
          });
          this.set(fight, 'windup', (windup || 1) / config.windupSpeed);
        } else if (fight.time > KiroDefence.RUSH_TIME) {
          this.circle(fight);
        }
        break;
      case 'windup':
        if (fight.duration - fight.time > config.lock) fight.yaw = toWolf;
        body.desiredYaw = fight.yaw;
        body.isFacing = true;
        enterState(body.clock, WOLF_STATE.windup);
        if (fight.time >= fight.duration) this.lunge(fight, distance);
        break;
      case 'lunge':
        body.desiredYaw = body.lungeYaw;
        enterState(body.clock, WOLF_STATE.lunge);
        if (fight.time >= fight.duration) this.bite(fight);
        break;
      case 'pin':
        this.hold(fight, delta);
        break;
      case 'recover':
      case 'hurt':
        body.desiredYaw = toWolf;
        body.isFacing = true;
        enterState(body.clock, KiroMotion.FOLLOW);
        if (fight.time >= fight.duration) this.backOff(fight);
        break;
      case 'back':
        body.desiredYaw = toWolf;
        body.isFacing = true;
        enterState(body.clock, WOLF_STATE.backstep);
        if (fight.time < fight.duration) break;
        body.speed = 0;
        if (fight.isGuard) {
          this.end(true);
          break;
        }
        if (Math.random() < KiroDefence.FLIP_CHANCE)
          fight.direction = -fight.direction;
        this.circle(fight);
        break;
    }
  }

  private runAt(wolf: Wolf, delta: number): void {
    const motion = this.motion;
    const { body, rig } = motion;
    motion.chase(wolf.x, wolf.z, KIRO.defend.runSpeed, delta);
    rig.play('Run', { fade: 0.2 });
    rig.setTimeScale(
      THREE.MathUtils.clamp(body.speed / rig.clipSpeed('Run'), 0.6, 1.6),
    );
  }

  private lunge(fight: KiroFight, distance: number): void {
    const { body, rig } = this.motion;
    const duration =
      rig.play('AttackLunge', { loop: false, fade: 0.05 }) || 0.25;
    const travel = THREE.MathUtils.clamp(
      distance - rig.headForward - 0.2,
      0.4,
      WOLVES.wild.lungeMax * rig.sizeScale,
    );
    body.lungeYaw = fight.yaw;
    body.lungeSpeed = travel / duration;
    body.speed = body.lungeSpeed;
    body.desiredYaw = body.lungeYaw;
    this.set(fight, 'lunge', duration);
    enterState(body.clock, WOLF_STATE.lunge);
  }

  private bite(fight: KiroFight): void {
    const { body, rig } = this.motion;
    const wolf = fight.wolf;
    const head = rig.headForward;
    const muzzleX = body.x + Math.sin(body.agent.yaw) * head;
    const muzzleZ = body.z + Math.cos(body.agent.yaw) * head;
    const reach = KIRO.defend.reach;
    const bit = (muzzleX - wolf.x) ** 2 + (muzzleZ - wolf.z) ** 2 < reach ** 2;
    body.speed = 0;
    if (bit && this.wolves.kiroBite(wolf)) {
      const gap = head + KIRO.defend.pinGap;
      fight.pinX = wolf.x - Math.sin(fight.yaw) * gap;
      fight.pinZ = wolf.z - Math.cos(fight.yaw) * gap;
      rig.play('Roar', { loop: true, fade: 0.1, timeScale: 0.8 });
      this.set(fight, 'pin', WOLVES.wild.kiroPin.time);
      return;
    }
    this.set(
      fight,
      'recover',
      rig.play('AttackEnd', { loop: false, fade: 0.05 }) || 0.2,
    );
  }

  private hold(fight: KiroFight, delta: number): void {
    const { body, grid } = this.motion;
    const share = Math.min(1, delta * KiroDefence.PIN_HOLD);
    const nextX = body.x + (fight.pinX - body.x) * share;
    const nextZ = body.z + (fight.pinZ - body.z) * share;
    if (grid.canStep(body.x, body.z, nextX, nextZ, body.region)) {
      body.x = nextX;
      body.z = nextZ;
    }
    body.speed = 0;
    body.desiredYaw = fight.yaw;
    body.isFacing = true;
    if (!(fight.wolf.pinTime > 0)) this.backOff(fight);
  }
}
