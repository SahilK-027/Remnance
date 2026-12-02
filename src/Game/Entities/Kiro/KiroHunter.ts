import * as THREE from 'three';
import { KIRO } from '../../../Config/kiro';
import type {
  KiroEvents,
  KiroHunt,
  KiroPrey,
  KiroPreyKind,
  KiroPreySource,
  KiroQuarry,
} from '../../../Types/kiro';
import type { WolfSenses } from '../../../Types/wolves';
import type EventEmitter from '../../Core/EventEmitter';
import type HuntRing from './HuntRing';
import type KiroMotion from './KiroMotion';

export default class KiroHunter {
  private static readonly PRONGHORN_AIMED_ONLY = true; // a herd outruns him, he goes only when she picks one
  private static readonly AIM_LIFT = 0.3; // m over the prey's feet the aim test looks at
  private static readonly WALK_AREA = 2; // m round prey that must be walkable

  private readonly motion: KiroMotion;
  private readonly ring: HuntRing;
  private readonly events: EventEmitter<KiroEvents>;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly prey: readonly (readonly [KiroPreyKind, KiroPreySource])[];
  private readonly candidates: KiroPrey[];
  private readonly point: { x: number; z: number };
  private readonly cameraPosition: THREE.Vector3;
  private readonly cameraDirection: THREE.Vector3;
  private readonly toward: THREE.Vector3;
  private scanTime: number; // s to the next scan

  public marked: KiroQuarry | null; // what R would send him after now
  public hunt: KiroHunt | null;

  public constructor(
    motion: KiroMotion,
    ring: HuntRing,
    events: EventEmitter<KiroEvents>,
    camera: THREE.PerspectiveCamera,
    prey: readonly (readonly [KiroPreyKind, KiroPreySource])[],
  ) {
    this.motion = motion;
    this.ring = ring;
    this.events = events;
    this.camera = camera;
    this.prey = prey;
    this.candidates = [];
    this.point = { x: 0, z: 0 };
    this.cameraPosition = new THREE.Vector3();
    this.cameraDirection = new THREE.Vector3();
    this.toward = new THREE.Vector3();
    this.scanTime = 0;
    this.marked = null;
    this.hunt = null;
  }

  public get label(): string | null {
    const hunt = this.hunt;
    if (hunt) {
      const note = hunt.isCarrying
        ? ' (carrying)'
        : hunt.doneTime > 0
          ? ' (delivered)'
          : '';
      return `${hunt.quarry.kind}${note}`;
    }
    return this.marked ? `target:${this.marked.kind}` : null;
  }

  public send(): boolean {
    if (this.hunt) {
      this.end();
      return true;
    }
    const marked = this.marked;
    if (!marked?.source.isLive(marked.prey)) return false;
    this.hunt = {
      quarry: marked,
      time: 0,
      lostTime: 0,
      doneTime: 0,
      isCarrying: false,
    };
    this.marked = null;
    this.motion.idleTime = 0;
    return true;
  }

  public end(): void {
    const hunt = this.hunt;
    if (!hunt) return;
    this.drop(hunt);
    hunt.quarry.source.clearPredator();
    this.hunt = null;
    this.motion.gaitCurrent = null;
    this.motion.idleTime = 0;
  }

  public scan(
    inyo: Readonly<WolfSenses>,
    delta: number,
    isFree: boolean,
    isAiming: boolean,
  ): void {
    const config = KIRO.hunt;
    if (!isFree || this.hunt || !inyo.isPresent || !inyo.isReachable) {
      this.marked = null;
      this.scanTime = 0;
      return;
    }
    const current = this.marked;
    if ((this.scanTime -= delta) > 0) {
      if (current && !current.source.isLive(current.prey)) this.marked = null;
      return;
    }
    this.scanTime = config.scanEvery;
    if (isAiming) {
      this.camera.getWorldPosition(this.cameraPosition);
      this.camera.getWorldDirection(this.cameraDirection);
    }
    let best: KiroQuarry | null = null;
    let bestDistance = Infinity;
    let aimed: KiroQuarry | null = null;
    let aimedCos = Math.cos(config.aimCone);
    for (const [kind, source] of this.prey) {
      const list = this.candidates;
      list.length = 0;
      source.liveNear(inyo.x, inyo.z, config.range, list);
      const nearestOk =
        kind !== 'pronghorn' || !KiroHunter.PRONGHORN_AIMED_ONLY;
      for (const prey of list) {
        if (!this.canReach(prey)) continue;
        const distance = (prey.x - inyo.x) ** 2 + (prey.z - inyo.z) ** 2;
        if (nearestOk && distance < bestDistance) {
          bestDistance = distance;
          best = { kind, source, prey };
        }
        if (!isAiming) continue;
        const cosine = this.aimCos(prey);
        if (cosine > aimedCos) {
          aimedCos = cosine;
          aimed = { kind, source, prey };
        }
      }
    }
    this.candidates.length = 0;
    const chosen = aimed ?? best;
    if (!chosen) this.marked = null;
    else if (current?.prey !== chosen.prey) this.marked = chosen;
  }

  public showRing(isBowOut: boolean): void {
    const hunt = this.hunt;
    const quarry = hunt?.quarry ?? this.marked;
    const isChasing = !!hunt && !hunt.isCarrying && hunt.doneTime <= 0;
    if (quarry && (isChasing || (!hunt && isBowOut))) {
      const { prey } = quarry;
      this.ring.show(prey.x, prey.y, prey.z);
    } else {
      this.ring.hide();
    }
  }

  public update(inyo: Readonly<WolfSenses>, delta: number): void {
    const hunt = this.hunt;
    if (!hunt) return;
    const motion = this.motion;
    const body = motion.body;
    motion.idleTime = 0;
    if (hunt.doneTime > 0) {
      body.desiredSpeed = 0;
      motion.isMoving = false;
      motion.look = motion.yawTo(inyo.x, inyo.z);
      if ((hunt.doneTime -= delta) <= 0) this.end();
      return;
    }
    if (motion.getUp()) return;
    hunt.time += delta;
    if (body.routeOk && body.stuckTime < 0.6)
      hunt.lostTime = Math.max(0, hunt.lostTime - delta);
    else hunt.lostTime += delta;
    if (hunt.isCarrying) this.carry(hunt, inyo, delta);
    else this.chase(hunt, inyo, delta);
  }

  private canReach(prey: KiroPrey): boolean {
    const { grid, body } = this.motion;
    return (
      grid.regionAt(prey.x, prey.z) === body.region &&
      grid.nearestWalkable(
        prey.x,
        prey.z,
        body.region,
        this.point,
        KiroHunter.WALK_AREA,
      )
    );
  }

  private aimCos(prey: KiroPrey): number {
    const from = this.cameraPosition;
    return this.toward
      .set(
        prey.x - from.x,
        prey.y + KiroHunter.AIM_LIFT - from.y,
        prey.z - from.z,
      )
      .normalize()
      .dot(this.cameraDirection);
  }

  private chase(
    hunt: KiroHunt,
    inyo: Readonly<WolfSenses>,
    delta: number,
  ): void {
    const config = KIRO.hunt;
    const motion = this.motion;
    const body = motion.body;
    const { source, prey } = hunt.quarry;
    if (
      !source.isLive(prey) ||
      motion.distanceTo(inyo.x, inyo.z) > config.leash ||
      hunt.time > config.giveUp ||
      hunt.lostTime > config.lostTime
    ) {
      this.events.emit('lostTrail');
      this.end();
      return;
    }
    if (motion.distanceTo(prey.x, prey.z) < config.catch) {
      const canCarry = !!source.carryTo;
      source.killBy(prey, canCarry);
      source.clearPredator();
      body.speed *= 0.3;
      hunt.time = 0;
      hunt.lostTime = 0;
      if (canCarry) {
        hunt.isCarrying = true;
      } else {
        body.desiredSpeed = 0;
        hunt.doneTime = config.after;
      }
      return;
    }
    source.setPredator(body.x, body.z, config.fear);
    motion.chase(prey.x, prey.z, config.speed, delta);
    motion.gaitCurrent = 'Run';
    motion.gait = 'Run';
    motion.isMoving = true;
  }

  private carry(
    hunt: KiroHunt,
    inyo: Readonly<WolfSenses>,
    delta: number,
  ): void {
    const config = KIRO.hunt;
    const motion = this.motion;
    const { body, rig } = motion;
    const { source, prey } = hunt.quarry;
    if (!source.isCorpse(prey)) {
      hunt.isCarrying = false;
      this.end();
      return;
    }
    const head = rig.headForward;
    const yaw = body.agent.yaw;
    source.carryTo?.(
      prey,
      body.x + Math.sin(yaw) * head,
      body.y + body.lift + rig.height * config.carryHeight,
      body.z + Math.cos(yaw) * head,
      yaw + Math.PI / 2,
    );
    const inyoDistance = motion.distanceTo(inyo.x, inyo.z);
    if (
      inyoDistance < config.dropAt ||
      hunt.time > config.giveUp ||
      hunt.lostTime > config.lostTime
    ) {
      this.drop(hunt);
      body.desiredSpeed = 0;
      hunt.doneTime = config.after;
      return;
    }
    motion.chase(
      inyo.x,
      inyo.z,
      THREE.MathUtils.clamp(inyoDistance * 0.9, 2.5, config.carrySpeed),
      delta,
    );
    motion.gaitCurrent = inyoDistance > config.carryRun ? 'Run' : 'Trot';
    motion.gait = motion.gaitCurrent;
    motion.isMoving = true;
  }

  private drop(hunt: KiroHunt): void {
    if (!hunt.isCarrying) return;
    hunt.isCarrying = false;
    const { source, prey } = hunt.quarry;
    if (source.isCorpse(prey)) source.dropHere?.(prey);
  }
}
