import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import { WOLF_STATE, WOLVES } from '../../../Config/wolves';
import type { KiroFight, KiroFightStep } from '../../../Types/kiro';
import type { FoeHolder, PetFoe } from '../../../Types/petDefence';
import type { Wolf, WolfBlow, WolfSenses } from '../../../Types/wolves';
import { enterState } from '../../Sim/Behaviour/stateMachine';
import type PulledFoe from '../../Systems/PetDefence/PulledFoe';
import { rollRange } from '../../Utils/random';
import Bonkie from '../Bonkies/Bonkie';
import type WildWolves from '../Wolves/WildWolves';
import KiroMotion from './KiroMotion';

export default class KiroDefence {
  private static readonly PIN_HOLD = 8;
  private static readonly RUSH_TIME = 3;
  private static readonly FIRST_BITE = -1e6; // far from the ids of Inyo's own blows

  private readonly motion: KiroMotion;
  private readonly wolves: WildWolves;
  private readonly pulled: PulledFoe;
  private readonly holder: FoeHolder;
  private guardCooldown: number;
  private bites: number;

  public threat: Wolf | null;
  public fight: KiroFight | null;

  public constructor(
    motion: KiroMotion,
    wolves: WildWolves,
    pulled: PulledFoe,
    holder: FoeHolder,
  ) {
    this.motion = motion;
    this.wolves = wolves;
    this.pulled = pulled;
    this.holder = holder;
    this.guardCooldown = 0;
    this.bites = 0;
    this.threat = null;
    this.fight = null;
  }

  public sense(delta: number): void {
    const body = this.motion.body;
    const threat = this.wolves.threat(body.x, body.z);
    this.threat =
      threat && this.motion.distanceTo(threat.x, threat.z) < KIRO.watchRadius
        ? threat
        : null;
    if (this.guardCooldown > 0) this.guardCooldown -= delta;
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
    this.leaveHers();
    const isFighting = this.guard(inyo, delta);
    if (this.fight) this.pulled.swap(this.holder, this.fight.foe);
    return isFighting;
  }

  private static mayTurn(step: KiroFightStep): boolean {
    return step === 'rush' || step === 'close' || step === 'circle';
  }

  private static isPinned(foe: PetFoe): boolean {
    return !(foe instanceof Bonkie) && foe.pinTime > 0;
  }

  private leaveHers(): void {
    const { fight } = this;
    if (
      fight &&
      this.pulled.isHers(fight.foe) &&
      KiroDefence.mayTurn(fight.step)
    )
      this.drop();
  }

  private guard(inyo: Readonly<WolfSenses>, delta: number): boolean {
    const { motion, fight } = this;
    if (fight) {
      const { foe } = fight;
      const isFar =
        Math.hypot(foe.x - inyo.x, foe.z - inyo.z) > KIRO.guard.leash;
      if (isFar || !this.pulled.isFighting(foe)) {
        this.end();
        return false;
      }
      this.tick(fight, delta);
      return true;
    }
    if (!inyo.isPresent || this.guardCooldown > 0) return false;
    const foe = this.held() ?? this.charging(inyo) ?? this.nearest(inyo);
    if (!foe) return false;
    const next: KiroFight = {
      foe,
      step: 'rush',
      time: 0,
      duration: 0,
      direction: Math.random() < 0.5 ? -1 : 1,
      yaw: motion.body.agent.yaw,
      pinX: 0,
      pinZ: 0,
    };
    this.fight = next;
    motion.isMoving = false;
    if (!motion.getUp()) this.tick(next, delta);
    return true;
  }

  private held(): PetFoe | null {
    const { current } = this.pulled;
    return current && !KiroDefence.isPinned(current) ? current : null;
  }

  private charging(inyo: Readonly<WolfSenses>): Wolf | null {
    const { near, charging } = KIRO.guard;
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
      const isFar = wolf.isOnKiro
        ? motion.distanceTo(wolf.x, wolf.z) > near
        : Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z) > charging;
      if (!isFar) return this.pulled.isHers(wolf) ? null : wolf;
    }
    return null;
  }

  private nearest(inyo: Readonly<WolfSenses>): PetFoe | null {
    const { motion, pulled } = this;
    let best: PetFoe | null = null;
    let least: number = KIRO.guard.near;
    pulled.forEachFoe((foe) => {
      const isElsewhere =
        !(foe instanceof Bonkie) && foe.region !== motion.body.region;
      if (isElsewhere || KiroDefence.isPinned(foe) || pulled.isHers(foe))
        return;
      const distance = Math.min(
        Math.hypot(foe.x - inyo.x, foe.z - inyo.z),
        motion.distanceTo(foe.x, foe.z),
      );
      if (distance >= least) return;
      least = distance;
      best = foe;
    });
    return best;
  }

  private end(): void {
    this.fight = null;
    this.motion.idleTime = 0;
    this.guardCooldown = KIRO.guard.cooldown;
    this.motion.rig.play('Idle', { fade: 0.3 });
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
    const { foe } = fight;
    const { clamp } = THREE.MathUtils;
    const distance = motion.distanceTo(foe.x, foe.z);
    const toFoe = Math.atan2(foe.x - body.x, foe.z - body.z);
    fight.time += delta;
    body.desiredSpeed = 0;
    body.isFacing = false;
    body.holdTime = 0;
    enterState(body.clock, KiroMotion.OWN_CLIP);
    motion.idleTime = 0;
    switch (fight.step) {
      case 'close':
        this.runAt(foe, delta);
        if (distance < config.ring + 1) this.circle(fight);
        break;
      case 'circle': {
        const angle =
          Math.atan2(body.x - foe.x, body.z - foe.z) + fight.direction * 0.75;
        const radius = distance + clamp(config.ring - distance, -1.2, 1.2);
        motion.brain.steerTo(
          body,
          foe.x + Math.sin(angle) * radius,
          foe.z + Math.cos(angle) * radius,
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
        this.runAt(foe, delta);
        if (distance <= config.lungeFrom) {
          body.speed = 0;
          fight.yaw = toFoe;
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
        if (fight.duration - fight.time > config.lock) fight.yaw = toFoe;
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
        body.desiredYaw = toFoe;
        body.isFacing = true;
        enterState(body.clock, KiroMotion.FOLLOW);
        if (fight.time >= fight.duration) this.backOff(fight);
        break;
      case 'back':
        body.desiredYaw = toFoe;
        body.isFacing = true;
        enterState(body.clock, WOLF_STATE.backstep);
        if (fight.time < fight.duration) break;
        body.speed = 0;
        this.end();
        break;
    }
  }

  private runAt(foe: PetFoe, delta: number): void {
    const motion = this.motion;
    const { rig } = motion;
    motion.chase(foe.x, foe.z, KIRO.defend.runSpeed, delta);
    rig.play('Run', { fade: 0.2 });
    motion.paceRun();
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
    const { foe } = fight;
    const head = rig.headForward;
    const muzzleX = body.x + Math.sin(body.agent.yaw) * head;
    const muzzleZ = body.z + Math.cos(body.agent.yaw) * head;
    const reach = KIRO.defend.reach;
    const bit = (muzzleX - foe.x) ** 2 + (muzzleZ - foe.z) ** 2 < reach ** 2;
    body.speed = 0;
    if (bit && this.holdsDown(foe)) {
      const gap = head + KIRO.defend.pinGap;
      fight.pinX = foe.x - Math.sin(fight.yaw) * gap;
      fight.pinZ = foe.z - Math.cos(fight.yaw) * gap;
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

  private holdsDown(foe: PetFoe): boolean {
    let isPinned = false;
    if (foe instanceof Bonkie) this.pulled.bite(foe, this.blowAt(foe));
    else isPinned = this.wolves.kiroBite(foe);
    this.pulled.pull(this.holder, foe);
    return isPinned;
  }

  private blowAt({ x, y, z }: Bonkie): WolfBlow {
    this.bites++;
    return {
      id: KiroDefence.FIRST_BITE - this.bites,
      x,
      y,
      z,
      radius: 1,
      yaw: this.motion.body.agent.yaw,
      shove: KIRO.guard.shove,
      isToss: false,
      hits: 0,
      isHarmless: true,
      sound: 'hit_flesh',
    };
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
    if (!KiroDefence.isPinned(fight.foe)) this.backOff(fight);
  }
}
