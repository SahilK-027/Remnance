import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import type { KiroErrand, KiroPrey, KiroPreySource } from '../../../Types/kiro';
import type { Wolf, WolfSenses, WolfTarget } from '../../../Types/wolves';
import { rollRange } from '../../Utils/random';
import type KiroMotion from './KiroMotion';

export default class KiroIdle {
  private static readonly SNIFF_REACHED = 0.7;
  private static readonly SNIFF_WALK = 6; // s at most walking to the spot
  private static readonly SNIFF_TRIES = 6;
  private static readonly SNIFF_NOT_HERE = 1.5; // m, a spot nearer than this is no errand
  private static readonly PREY_LOOK_CHANCE = 0.6;
  private static readonly PIVOT_SETTLED = 0.3;
  private static readonly PIVOT_GAIN = 2.2;
  private static readonly PIVOT_MOVING = 0.05;
  private static readonly GROWL_FACING = 0.6;
  private static readonly HOWL_NIGHT = 0.05; // low, so dusk and dawn count as night

  private readonly motion: KiroMotion;
  private readonly target: WolfTarget;
  private readonly rabbits: KiroPreySource | null;
  private readonly candidates: KiroPrey[];
  private errandTime: number;
  private nextLook: number;
  private pivot: boolean;
  private pivotVelocity: number;
  private howlAt: number;
  private lastHowl: number;
  private clock: number;
  private growledAt: Wolf | null;
  private wasIdle: boolean;

  public errand: KiroErrand | null;
  public canWander: boolean; // false while he keeps out of a fight

  public constructor(
    motion: KiroMotion,
    target: WolfTarget,
    rabbits: KiroPreySource | null,
  ) {
    this.motion = motion;
    this.target = target;
    this.rabbits = rabbits;
    this.candidates = [];
    this.errandTime = rollRange(KIRO.errands.every);
    this.nextLook = rollRange(KIRO.lookAt);
    this.pivot = false;
    this.pivotVelocity = 0;
    this.howlAt = Number.NaN;
    this.lastHowl = 0;
    this.clock = 0;
    this.growledAt = null;
    this.wasIdle = false;
    this.errand = null;
    this.canWander = true;
  }

  public beginFrame(threat: Wolf | null, delta: number): void {
    this.clock += delta;
    if (!threat) this.growledAt = null;
    this.wasIdle = false;
  }

  public endFrame(): void {
    if (!this.wasIdle) this.errand = null;
  }

  public update(
    inyo: Readonly<WolfSenses>,
    threat: Wolf | null,
    delta: number,
  ): void {
    const motion = this.motion;
    const { body, rig } = motion;
    this.wasIdle = true;
    body.desiredSpeed = 0;
    if (motion.isResting) {
      const isHowlDue =
        inyo.night > KiroIdle.HOWL_NIGHT &&
        this.clock - this.lastHowl > KIRO.howl.restGap;
      if (threat || isHowlDue) motion.getUp();
      else motion.rest(delta);
      return;
    }
    motion.idleTime += delta;
    if (motion.clipTime > 0 && (motion.clipTime -= delta) <= 0)
      rig.play('Idle', { fade: 0.4 });
    if (threat || !this.canWander) this.errand = null;
    const errand = this.errand;
    if (errand?.kind === 'sniff') {
      this.sniff(errand, delta);
      return;
    }
    const watched = threat ?? errand?.look ?? inyo;
    const offset = motion.yawTo(watched.x, watched.z);
    body.isFacing = false;
    const lying =
      rig.currentName === 'LieDown' || rig.currentName === 'LieLoop';
    motion.look = lying ? 0 : offset;
    if (this.turn(offset, !!threat, delta)) return;
    if (body.speed > 0.25) return;
    if (threat) {
      this.growl(threat, offset);
      return;
    }
    if (this.canWander && this.tickErrand(inyo, delta)) return;
    if (this.howl(inyo, delta)) return;
    if (motion.clipTime > 0) return;
    if (motion.idleTime > KIRO.lieAfter) {
      motion.rest(delta);
      return;
    }
    if (motion.idleTime > this.nextLook) {
      this.nextLook = motion.idleTime + rollRange(KIRO.lookAt);
      motion.clipTime = rig.play('LookAround', { loop: false, fade: 0.35 });
    }
  }

  private turn(offset: number, isThreat: boolean, delta: number): boolean {
    const motion = this.motion;
    const body = motion.body;
    const { clamp } = THREE.MathUtils;
    if (Math.abs(offset) > (isThreat ? KIRO.watchPivot : KIRO.pivotFrom))
      this.pivot = true;
    else if (Math.abs(offset) < KiroIdle.PIVOT_SETTLED) this.pivot = false;
    const wanted = this.pivot
      ? clamp(offset * KiroIdle.PIVOT_GAIN, -KIRO.pivotRate, KIRO.pivotRate)
      : 0;
    const accel = KIRO.pivotAccel * delta;
    this.pivotVelocity += clamp(wanted - this.pivotVelocity, -accel, accel);
    if (Math.abs(this.pivotVelocity) <= KiroIdle.PIVOT_MOVING) return false;
    body.agent.yaw += this.pivotVelocity * delta;
    body.desiredYaw = body.agent.yaw;
    body.yawVelocity = 0;
    body.headingX = Number.NaN;
    const share = Math.min(1, Math.abs(this.pivotVelocity) / KIRO.pivotRate);
    body.desiredSpeed = KIRO.turnWalk * (0.35 + 0.65 * share);
    motion.gait = 'Walk';
    motion.clipTime = 0;
    return true;
  }

  private growl(threat: Wolf, offset: number): void {
    const motion = this.motion;
    if (
      this.growledAt !== threat &&
      motion.clipTime <= 0 &&
      Math.abs(offset) < KiroIdle.GROWL_FACING
    ) {
      this.growledAt = threat;
      motion.clipTime = motion.rig.play('Roar', { loop: false, fade: 0.25 });
    }
    motion.idleTime = Math.min(motion.idleTime, 1);
    this.howlAt = Infinity;
  }

  private howl(inyo: Readonly<WolfSenses>, delta: number): boolean {
    const motion = this.motion;
    const config = KIRO.howl;
    if (!Number.isFinite(this.howlAt) || motion.idleTime < delta * 1.5) {
      const isNight = inyo.night > KiroIdle.HOWL_NIGHT;
      const gap = isNight ? config.gap : config.dayGap;
      const ok =
        this.clock - this.lastHowl > gap && Math.random() < config.chance;
      this.howlAt = ok ? rollRange(config.after) : Infinity;
    }
    if (motion.idleTime <= this.howlAt || motion.clipTime > 0) return false;
    this.howlAt = Infinity;
    this.lastHowl = this.clock;
    motion.clipTime = motion.rig.play('Howl', { loop: false, fade: 0.4 });
    return true;
  }

  private tickErrand(inyo: Readonly<WolfSenses>, delta: number): boolean {
    const config = KIRO.errands;
    const motion = this.motion;
    const body = motion.body;
    if (!inyo.isReachable || this.target.isInBoat || this.target.isGliding) {
      this.errand = null;
      return false;
    }
    const errand = this.errand;
    if (errand) {
      errand.time -= delta;
      if (
        errand.time <= 0 ||
        (errand.look && !this.rabbits?.isLive(errand.look))
      )
        this.errand = null;
      return true;
    }
    if (motion.clipTime > 0) return false;
    this.errandTime -= delta;
    if (this.errandTime > 0) return false;
    this.errandTime = rollRange(config.every);
    const rabbit = this.nearestRabbit(config.preyLook);
    if (rabbit && Math.random() < KiroIdle.PREY_LOOK_CHANCE) {
      this.errand = {
        kind: 'prey',
        x: rabbit.x,
        z: rabbit.z,
        look: rabbit,
        time: rollRange(config.lookTime),
        walkTime: 0,
        isThere: true,
        isDown: false,
      };
      motion.clipTime = motion.rig.play('Notice', { loop: false, fade: 0.25 });
      return true;
    }
    const { grid } = motion;
    for (let i = 0; i < KiroIdle.SNIFF_TRIES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = rollRange(config.range);
      const x = inyo.x + Math.sin(angle) * radius;
      const z = inyo.z + Math.cos(angle) * radius;
      if (motion.distanceTo(x, z) < KiroIdle.SNIFF_NOT_HERE) continue;
      if (
        !grid.walkable(x, z, body.region) ||
        grid.isInProp(x, z) ||
        !grid.lineOfSight(body.x, body.z, x, z, body.region)
      )
        continue;
      this.errand = {
        kind: 'sniff',
        x,
        z,
        look: null,
        time: rollRange(config.sniffTime),
        walkTime: 0,
        isThere: false,
        isDown: false,
      };
      return true;
    }
    return false;
  }

  private nearestRabbit(radius: number): KiroPrey | null {
    if (!this.rabbits) return null;
    const motion = this.motion;
    const list = this.candidates;
    list.length = 0;
    this.rabbits.liveNear(motion.body.x, motion.body.z, radius, list);
    let best: KiroPrey | null = null;
    let bestDistance = Infinity;
    for (const prey of list) {
      const distance = motion.distanceTo(prey.x, prey.z);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = prey;
      }
    }
    list.length = 0;
    return best;
  }

  private sniff(errand: KiroErrand, delta: number): void {
    const motion = this.motion;
    const { body, rig } = motion;
    motion.look = 0;
    if (!errand.isThere) {
      errand.walkTime += delta;
      if (
        motion.distanceTo(errand.x, errand.z) < KiroIdle.SNIFF_REACHED ||
        errand.walkTime > KiroIdle.SNIFF_WALK ||
        body.stuckTime > 0.6
      ) {
        errand.isThere = true;
      } else {
        motion.brain.steerTo(
          body,
          errand.x,
          errand.z,
          rig.clipSpeed('Walk'),
          true,
        );
        motion.gait = 'Walk';
      }
      return;
    }
    if (!errand.isDown) {
      motion.gait = 'Walk';
      if (body.speed >= 0.25) return;
      errand.isDown = true;
      motion.clipTime = 0;
      rig.play('Eat', { fade: 0.4 });
    }
    errand.time -= delta;
    if (errand.time > 0) return;
    this.errand = null;
    this.errandTime = rollRange(KIRO.errands.every);
    rig.play('Idle', { fade: 0.4 });
  }
}
