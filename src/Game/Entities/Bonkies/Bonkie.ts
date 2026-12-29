import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import type {
  BonkieAttack,
  BonkieQuarry,
  BonkieSpot,
  BonkieStage,
  BonkieState,
} from '../../../Types/bonkies';
import type {
  NavAvoid,
  NavPath,
  NavPoint,
  SteerAgent,
} from '../../../Types/navigation';
import type { SwordBlow } from '../../../Types/sword';
import type { WolfBlow } from '../../../Types/wolves';
import PathFinder from '../../Sim/Navigation/PathFinder';
import Steering from '../../Sim/Navigation/Steering';
import { shortestAngle } from '../../Utils/angle';
import { rollRange } from '../../Utils/random';
import type BonkieDust from './BonkieDust';
import type BonkieRig from './BonkieRig';

export default class Bonkie {
  private static readonly PATH_EVERY = 0.5;
  private static readonly PATH_REACHED = 0.7;
  private static readonly SHOVE_END = 0.05;
  private static readonly WALK_FROM = 0.25; // slower than this he stands
  private static readonly STRAFE_TURN = 0.7; // he turns toward where he walks while he waits
  private static readonly RISE_FADE = 0.25;
  private static readonly SPOT_REACHED = 0.25;
  private static readonly EDGE_REACHED = 0.3; // to the nearest spot he can stand on, from there he only turns
  private static readonly BODY_HEIGHT = 1.1;
  private static readonly RATTLE_CHANCE = 0.5;

  private readonly stage: BonkieStage;
  private quarry: BonkieQuarry; // Inyo, or the pet that holds him
  private readonly paths: PathFinder;
  private readonly steering: Steering;
  private readonly agent: SteerAgent;
  private readonly path: NavPath;
  private readonly core: NavPoint; // nearest point of Inyo, or of the pet she rides
  private readonly goal: NavPoint;
  private readonly edge: NavPoint; // nearest ground to Inyo he can walk to
  private readonly avoid: NavAvoid[];
  private readonly club: THREE.Matrix4;
  private readonly onShatter: (bonkie: Bonkie, club: THREE.Matrix4) => void;
  private rig: BonkieRig | null;
  private dust: BonkieDust | null;
  private readonly region: number;
  private time: number; // in the state
  private attack: BonkieAttack | null;
  private hasSwung: boolean;
  private hasHit: boolean;
  private hasThudded: boolean;
  private lastBlow: number; // id of the last attack that hit him
  private staggers: number;
  private staggerTime: number; // left for the next cut to count as in a row
  private guardTime: number; // cuts do not stop him for this long
  private isCountering: boolean;
  private attackIn: number; // until he may attack
  private speed: number;
  private way: number; // the way he walks
  private sinceWay: number; // time since he last took a step
  private spin: number;
  private hasTurned: boolean; // in this frame
  private hasHadTurn: boolean; // struck or was cut out of it
  private shoveX: number;
  private shoveZ: number;
  private waitSide: number; // of the view he waits on, 1 or -1
  private swaySide: number; // 1 or -1
  private swayTime: number;
  private tauntTime: number; // left of standing and taunting her
  private pathTime: number;
  private stateValue: BonkieState;
  private hp: number;

  public readonly index: number;
  public readonly home: BonkieSpot;
  public x: number;
  public y: number;
  public z: number;
  public isAttacker: boolean; // the one whose turn it is, the other waits aside
  public mate: Bonkie | null;

  public constructor(
    index: number,
    home: BonkieSpot,
    stage: BonkieStage,
    onShatter: (bonkie: Bonkie, club: THREE.Matrix4) => void,
  ) {
    this.index = index;
    this.home = home;
    this.stage = stage;
    this.quarry = stage;
    this.onShatter = onShatter;
    this.paths = new PathFinder(stage.navGrid);
    this.steering = new Steering(stage.navGrid);
    this.agent = Steering.createAgent();
    this.path = PathFinder.createPath();
    this.core = { x: 0, z: 0 };
    this.goal = { x: 0, z: 0 };
    this.edge = { x: 0, z: 0 };
    this.avoid = [];
    this.club = new THREE.Matrix4();
    this.rig = null;
    this.dust = null;
    this.region = stage.navGrid.regionAt(home.x, home.z);
    this.time = 0;
    this.attack = null;
    this.hasSwung = false;
    this.hasHit = false;
    this.hasThudded = false;
    this.lastBlow = 0;
    this.staggers = 0;
    this.staggerTime = 0;
    this.guardTime = 0;
    this.isCountering = false;
    this.attackIn = 0;
    this.speed = 0;
    this.way = 0;
    this.sinceWay = Infinity;
    this.spin = 0;
    this.hasTurned = false;
    this.hasHadTurn = false;
    this.shoveX = 0;
    this.shoveZ = 0;
    this.waitSide = index % 2 ? 1 : -1;
    this.swaySide = this.waitSide;
    this.swayTime = 0;
    this.tauntTime = 0;
    this.pathTime = 0;
    this.stateValue = 'buried';
    this.hp = BONKIES.health;
    this.x = home.x;
    this.y = 0;
    this.z = home.z;
    this.isAttacker = false;
    this.mate = null;
  }

  public get state(): BonkieState {
    return this.stateValue;
  }

  public get health(): number {
    return this.hp;
  }

  public get share(): number {
    return Math.max(0, this.hp / BONKIES.health);
  }

  public get head(): THREE.Object3D | null {
    return this.rig?.head ?? null;
  }

  public get body(): BonkieRig | null {
    return this.rig;
  }

  public get isUp(): boolean {
    const { stateValue: state } = this;
    return (
      state === 'alert' ||
      state === 'fighting' ||
      state === 'attacking' ||
      state === 'staggered'
    );
  }

  public get yaw(): number {
    return this.agent.yaw;
  }

  public get isOut(): boolean {
    return this.stateValue !== 'buried' && this.stateValue !== 'beaten';
  }

  public get isTurnOver(): boolean {
    return this.hasHadTurn;
  }

  public get isSwinging(): boolean {
    return this.stateValue === 'attacking' || this.stateValue === 'staggered';
  }

  public get middle(): number {
    return this.y + Bonkie.BODY_HEIGHT;
  }

  public setBeaten(isBeaten: boolean): void {
    this.enter(isBeaten ? 'beaten' : 'buried');
    this.hp = BONKIES.health;
  }

  public rise(rig: BonkieRig, dust: BonkieDust, at: BonkieSpot): void {
    this.rig = rig;
    this.dust = dust;
    this.x = at.x;
    this.z = at.z;
    this.hp = BONKIES.health;
    this.speed = 0;
    this.shoveX = 0;
    this.shoveZ = 0;
    this.staggers = 0;
    this.guardTime = 0;
    this.isCountering = false;
    this.attackIn = 0;
    this.tauntTime = 0;
    this.pathTime = 0;
    this.path.count = 0;
    const { position } = this.stage.target;
    this.agent.yaw = Math.atan2(position.x - at.x, position.z - at.z);
    rig.show(at.x, at.z, this.agent.yaw);
    rig.play('Rise', { fade: 0, speed: BONKIES.riseSpeed });
    rig.pose();
    this.y = rig.holder.position.y;
    const length = rig.lengthOf('Rise') / BONKIES.riseSpeed;
    dust.dropMound(this.x, this.y, this.z, length + 2.6);
    this.say('bonkie_rise');
    this.enter('rising');
  }

  public goFor(quarry: BonkieQuarry | null): void {
    this.quarry = quarry ?? this.stage;
    if (!quarry) this.isAttacker = false;
  }

  public takeTurn(attackIn = Math.min(this.attackIn, BONKIES.turnDelay)): void {
    this.isAttacker = true;
    this.tauntTime = 0;
    this.hasHadTurn = false;
    this.attackIn = attackIn;
  }

  public digIn(): void {
    if (!this.rig || !this.isUp) return;
    this.rig.play('Rise', {
      fade: Bonkie.RISE_FADE,
      speed: -BONKIES.digSpeed,
    });
    this.dust?.dropMound(this.x, this.y, this.z, 3.4);
    this.say('bonkie_rise');
    this.enter('digging');
  }

  public wasHitBy(blow: number): boolean {
    return this.isUp && this.lastBlow === blow;
  }

  public takeBlow(blow: WolfBlow | SwordBlow): boolean {
    if (!this.isUp || this.lastBlow === blow.id) return false;
    this.lastBlow = blow.id;
    const isSpin = 'isSpin' in blow && blow.isSpin;
    const hits = isSpin ? Math.max(blow.hits, BONKIES.spinHits) : blow.hits;
    const isHarmless = 'isHarmless' in blow && blow.isHarmless;
    const isHeavy = blow.isToss || hits >= BONKIES.stagger.heavyHits;
    this.wound(isHarmless ? 0 : hits, isHeavy);
    this.shove(blow);
    return true;
  }

  public takeArrow(isHead: boolean): void {
    if (this.isUp) this.wound(isHead ? BONKIES.headHits : 1, isHead);
  }

  public update(delta: number, night: number): void {
    const { rig } = this;
    if (!rig) return;
    this.time += delta;
    this.staggerTime -= delta;
    if (this.staggerTime <= 0) this.staggers = 0;
    this.guardTime = Math.max(0, this.guardTime - delta);
    this.attackIn -= delta;
    this.sinceWay += delta;
    this.hasTurned = false;
    this.findCore();
    this.act(delta, rig);
    this.stopSpin();
    if (this.isUp || this.stateValue === 'dying') this.settle(delta);
    if (!this.rig) return;
    if (!rig.isBroken) {
      rig.place(this.x, this.z, this.agent.yaw);
      this.y = rig.holder.position.y;
    }
    rig.update(delta, night);
  }

  private get isBraced(): boolean {
    return this.stateValue === 'attacking' && !this.hasThudded;
  }

  private act(delta: number, rig: BonkieRig): void {
    switch (this.stateValue) {
      case 'buried':
      case 'beaten':
        return;
      case 'rising':
        rig.rise(delta, this.time * BONKIES.riseSpeed);
        if (this.time >= rig.lengthOf('Rise') / BONKIES.riseSpeed)
          this.notice(rig);
        return;
      case 'alert':
        this.turnTo(this.core, delta);
        if (this.time >= BONKIES.alertTime) this.enter('fighting');
        return;
      case 'fighting':
        this.fight(delta, rig);
        return;
      case 'attacking':
        this.swing(delta, rig);
        return;
      case 'staggered':
        if (this.time >= BONKIES.stagger.length) this.recover(rig);
        return;
      case 'digging':
        rig.dig(delta);
        if (this.time >= rig.lengthOf('Rise') / BONKIES.digSpeed)
          this.leave('buried');
        return;
      case 'dying':
        if (this.time >= BONKIES.shatter.at) this.shatter(rig);
        return;
      case 'broken':
        if (rig.isGone) this.leave('beaten');
        return;
      default: {
        const unknown: never = this.stateValue;
        throw new Error(`Unknown Bonkie state "${String(unknown)}"`);
      }
    }
  }

  private enter(state: BonkieState): void {
    this.stateValue = state;
    this.time = 0;
  }

  private leave(state: 'buried' | 'beaten'): void {
    this.rig?.hide();
    this.rig = null;
    this.dust = null;
    this.hp = BONKIES.health;
    this.isAttacker = false;
    this.enter(state);
  }

  private notice(rig: BonkieRig): void {
    rig.play('Alert', { fade: Bonkie.RISE_FADE });
    this.say('bonkie_growl');
    this.enter('alert');
  }

  private fight(delta: number, rig: BonkieRig): void {
    const { target } = this.quarry;
    if (target.isDowned) {
      this.halt(delta);
      rig.play('Idle', { isLoop: true, fade: 0.25 });
      return;
    }
    if (this.isAttacker) this.approach(delta);
    else this.standBy(delta, rig);
    this.showGait(rig);
  }

  private approach(delta: number): void {
    const { core } = this;
    const distance = this.distanceTo(core);
    const attack = this.chooseAttack(distance);
    if (attack) {
      this.startAttack(attack);
      return;
    }
    const { smash } = BONKIES;
    const { run, walk, runFrom } = BONKIES.speed;
    const isWaiting = this.attackIn > 0 && distance < smash.within + 0.6;
    if (isWaiting) {
      this.waitAt(delta, smash.within + 0.3, 0, false);
      return;
    }
    const pace = distance > runFrom + smash.within ? run : (run + walk) / 2;
    const edge = this.edgeNear(core);
    if (edge !== core && this.distanceTo(edge) < Bonkie.EDGE_REACHED) {
      this.halt(delta);
      this.turnTo(core, delta);
      return;
    }
    this.walkTo(edge, pace, delta, true);
  }

  private edgeNear(to: NavPoint): NavPoint {
    const { navGrid } = this.stage;
    const { edge, home, region } = this;
    const island = navGrid.islandAt(home.x, home.z);
    const isFound = navGrid.nearestWalkable(
      to.x,
      to.z,
      region,
      edge,
      BONKIES.smash.within,
      0,
      island,
    );
    const isOpen = edge.x === to.x && edge.z === to.z;
    return isFound && !isOpen ? edge : to;
  }

  private chooseAttack(distance: number): BonkieAttack | null {
    const { smash, claw, clawChance } = BONKIES;
    if (this.attackIn > 0) return null;
    if (distance > smash.within) return null;
    const isFacing = Math.abs(this.angleTo(this.core)) < 0.6;
    if (!isFacing) return null;
    if (distance < claw.within && Math.random() < clawChance) return claw;
    return smash;
  }

  private startAttack(attack: BonkieAttack): void {
    this.attack = attack;
    this.tauntTime = 0;
    this.hasSwung = false;
    this.hasHit = false;
    this.hasThudded = false;
    this.speed = 0;
    this.rig?.play(attack.clip, { fade: 0.12 });
    if (attack === BONKIES.smash) this.say('bonkie_growl');
    this.enter('attacking');
  }

  private swing(delta: number, rig: BonkieRig): void {
    const { attack, time, core } = this;
    if (!attack) {
      this.recover(rig);
      return;
    }
    if (time < attack.aimUntil) {
      this.turnTo(core, delta);
      if (this.distanceTo(core) > attack.ahead) this.step(attack.step * delta);
    }
    if (!this.hasSwung && time >= attack.swingAt) {
      this.hasSwung = true;
      const isSmash = attack === BONKIES.smash;
      this.say(isSmash ? 'bonkie_swing' : 'bonkie_claw');
    }
    if (time >= attack.from && time <= attack.to && !this.hasHit)
      this.hasHit = this.land(attack);
    if (time >= attack.to && !this.hasThudded) {
      this.hasThudded = true;
      this.guardTime = 0;
      if (attack === BONKIES.smash) this.thud(attack);
    }
    if (time < attack.length) return;
    this.isCountering = false;
    this.hasHadTurn = true;
    this.attackIn = rollRange(BONKIES.attackGap);
    this.enter('fighting');
  }

  private land(attack: BonkieAttack): boolean {
    const { target, shield } = this.quarry;
    if (target.isDowned) return false;
    const x = this.x + Math.sin(this.agent.yaw) * attack.ahead;
    const z = this.z + Math.cos(this.agent.yaw) * attack.ahead;
    const guard = shield();
    this.findCore(x, z);
    const { core } = this;
    const reach = attack.radius + (guard?.gap ?? 0);
    if (Math.hypot(core.x - x, core.z - z) > reach) return false;
    if (Math.abs(target.position.y - this.y) > BONKIES.climbHeight && !guard)
      return false;
    if (guard?.takeBite()) return true;
    return target.takeHit(attack.damage, this.x, this.z);
  }

  private thud(attack: BonkieAttack): void {
    const x = this.x + Math.sin(this.agent.yaw) * attack.ahead;
    const z = this.z + Math.cos(this.agent.yaw) * attack.ahead;
    const ground = this.stage.heightField.getHeight(x, z);
    this.dust?.breakGround(x, ground, z, 0.5, 0.16);
  }

  private recover(rig: BonkieRig): void {
    if (this.isCountering && this.mate?.stateValue !== 'attacking') {
      this.startAttack(BONKIES.smash);
      return;
    }
    this.isCountering = false;
    rig.play('Idle', { isLoop: true, fade: 0.15 });
    this.enter('fighting');
  }

  private wound(hits: number, isHeavy: boolean): void {
    this.hp -= hits;
    this.say('bonkie_hit');
    const { x, z } = this;
    this.dust?.chip({ x, y: this.middle, z }, this.y, 0.3);
    if (this.hp <= 0) {
      this.rig?.play('Death', { fade: 0.1 });
      this.enter('dying');
      return;
    }
    this.stagger(isHeavy);
  }

  private shove({ yaw, shove }: WolfBlow | SwordBlow): void {
    const { share, least, most, steady } = BONKIES.shove;
    const push = this.isCountering
      ? most
      : THREE.MathUtils.clamp(shove * share, least, most);
    const speed = this.isBraced ? push * steady : push;
    this.shoveX = Math.sin(yaw) * speed;
    this.shoveZ = Math.cos(yaw) * speed;
  }

  private stagger(isHeavy: boolean): void {
    const { most, memory, speed, guard } = BONKIES.stagger;
    if ((this.guardTime > 0 || this.isBraced) && !isHeavy) return;
    this.staggers++;
    this.staggerTime = memory;
    if (this.staggers >= most) {
      this.staggers = 0;
      this.guardTime = guard;
      this.isCountering = this.mate?.stateValue !== 'attacking';
    }
    this.attack = null;
    this.tauntTime = 0;
    this.speed = 0;
    this.hasHadTurn = true;
    this.rig?.play('Hit', { fade: 0.06, speed });
    this.enter('staggered');
  }

  private shatter(rig: BonkieRig): void {
    rig.holder.updateMatrixWorld(true);
    this.club.copy(rig.club.matrixWorld);
    rig.shatter(this.agent.yaw);
    this.say('bonkie_shatter');
    this.enter('broken');
    this.onShatter(this, this.club);
  }

  private standBy(delta: number, rig: BonkieRig): void {
    const { radius, spread, aside, tauntChance } = BONKIES.ring;
    const { core } = this;
    const isInView = Math.abs(this.sideOf(this)) < BONKIES.ring.inView;
    this.tauntTime = isInView ? this.tauntTime - delta : 0;
    if (this.tauntTime > 0) {
      this.halt(delta);
      this.turnTo(core, delta);
      return;
    }
    const isTurning = this.swayTime <= delta;
    const isFar = this.distanceTo(core) > radius + spread + 1.5;
    this.waitAt(delta, radius, aside * this.freeSide(), isFar || !isInView);
    if (isTurning && isInView && Math.random() < tauntChance) this.taunt(rig);
  }

  private freeSide(): number {
    const { mate } = this;
    const own = this.sideOf(this);
    const mates = mate?.isUp ? mate.sideOf(mate) : 0;
    const isMateAside =
      Math.abs(mates) > BONKIES.ring.sway &&
      Math.abs(mates) < BONKIES.ring.inView;
    if (isMateAside) this.waitSide = -Math.sign(mates);
    else if (Math.abs(own) > BONKIES.ring.sway) this.waitSide = Math.sign(own);
    return this.waitSide;
  }

  private sideOf({ x, z }: NavPoint): number {
    const { core } = this;
    return shortestAngle(
      this.stage.viewYaw(),
      Math.atan2(x - core.x, z - core.z),
    );
  }

  private taunt(rig: BonkieRig): void {
    this.tauntTime = rig.lengthOf('Alert');
    rig.play('Alert', { fade: Bonkie.RISE_FADE });
    this.say('bonkie_growl');
  }

  private waitAt(
    delta: number,
    radius: number,
    side: number,
    isHurried: boolean,
  ): void {
    const { core, goal } = this;
    const { turn, sway } = BONKIES.ring;
    const { run, walk } = BONKIES.speed;
    this.swayTime -= delta;
    if (this.swayTime <= 0) {
      this.swayTime = rollRange(turn);
      this.swaySide = -this.swaySide;
      if (Math.random() < Bonkie.RATTLE_CHANCE) this.say('bonkie_rattle');
    }
    const own = this.sideOf(this);
    const left = side + sway * this.swaySide - own;
    const angle =
      this.stage.viewYaw() + own + THREE.MathUtils.clamp(left, -0.5, 0.5);
    goal.x = core.x + Math.sin(angle) * radius;
    goal.z = core.z + Math.cos(angle) * radius;
    if (this.distanceTo(goal) < Bonkie.SPOT_REACHED) {
      this.halt(delta);
      this.turnTo(core, delta);
      return;
    }
    this.walkTo(goal, isHurried ? run : walk, delta, isHurried);
  }

  private walkTo(
    to: NavPoint,
    pace: number,
    delta: number,
    isFacingWay: boolean,
  ): void {
    const next = this.nextPoint(to, delta);
    const { agent, avoid, mate } = this;
    agent.x = this.x;
    agent.z = this.z;
    avoid.length = 0;
    if (mate?.isUp)
      avoid.push({ x: mate.x, z: mate.z, radius: BONKIES.matesGap });
    const faced = agent.yaw;
    const wanted = this.steering.steer(
      agent,
      next.x - this.x,
      next.z - this.z,
      this.region,
      pace,
      avoid,
    );
    agent.yaw = faced;
    const way = this.easeWay(wanted, delta);
    this.speed = THREE.MathUtils.damp(
      this.speed,
      pace,
      BONKIES.speed.ease,
      delta,
    );
    this.move(
      Math.sin(way) * this.speed * delta,
      Math.cos(way) * this.speed * delta,
    );
    if (isFacingWay) {
      this.turnBy(shortestAngle(faced, way), delta);
      return;
    }
    const toInyo = this.angleTo(this.core);
    const aside = THREE.MathUtils.clamp(
      shortestAngle(faced + toInyo, way),
      -Bonkie.STRAFE_TURN,
      Bonkie.STRAFE_TURN,
    );
    this.turnBy(toInyo + aside, delta);
  }

  private easeWay(wanted: number, delta: number): number {
    const { way: ease, forget } = BONKIES.steady;
    const share =
      this.sinceWay > forget + delta ? 1 : 1 - Math.exp(-ease * delta);
    this.way += shortestAngle(this.way, wanted) * share;
    this.sinceWay = 0;
    return this.way;
  }

  private nextPoint(to: NavPoint, delta: number): NavPoint {
    const { path, region } = this;
    const { navGrid } = this.stage;
    if (navGrid.lineOfSight(this.x, this.z, to.x, to.z, region)) {
      path.count = 0;
      this.pathTime = 0;
      return to;
    }
    this.pathTime -= delta;
    if (this.pathTime <= 0) {
      this.pathTime = Bonkie.PATH_EVERY;
      this.paths.findPath(this.x, this.z, to.x, to.z, region, path);
    }
    for (let i = 0; i < path.count; i++) {
      const x = path.points[i * 2] ?? to.x;
      const z = path.points[i * 2 + 1] ?? to.z;
      const isBehind = Math.hypot(x - this.x, z - this.z) < Bonkie.PATH_REACHED;
      if (isBehind && i < path.count - 1) continue;
      this.goal.x = x;
      this.goal.z = z;
      return this.goal;
    }
    return to;
  }

  private step(length: number): void {
    const { yaw } = this.agent;
    this.move(Math.sin(yaw) * length, Math.cos(yaw) * length);
  }

  private move(alongX: number, alongZ: number): void {
    const { navGrid } = this.stage;
    const { x, z, region } = this;
    if (navGrid.canStep(x, z, x + alongX, z + alongZ, region)) {
      this.x += alongX;
      this.z += alongZ;
      return;
    }
    if (navGrid.canStep(x, z, x + alongX, z, region)) this.x += alongX;
    else if (navGrid.canStep(x, z, x, z + alongZ, region)) this.z += alongZ;
    else this.speed = 0;
  }

  private settle(delta: number): void {
    if (Math.hypot(this.shoveX, this.shoveZ) > Bonkie.SHOVE_END) {
      this.move(this.shoveX * delta, this.shoveZ * delta);
      const left = Math.exp(-BONKIES.shove.ease * delta);
      this.shoveX *= left;
      this.shoveZ *= left;
    }
    this.findCore();
    const gap = BONKIES.bodyGap + (this.quarry.shield()?.gap ?? 0);
    this.keepFrom(this.core, gap);
    const { mate } = this;
    if (mate?.isUp) this.keepFrom(mate, BONKIES.matesGap * 0.6);
  }

  private keepFrom(other: NavPoint, gap: number): void {
    const awayX = this.x - other.x;
    const awayZ = this.z - other.z;
    const distance = Math.hypot(awayX, awayZ);
    if (distance >= gap || distance < 1e-3) return;
    const push = (gap - distance) / distance;
    const { speed } = this;
    this.move(awayX * push, awayZ * push);
    this.speed = speed;
  }

  private halt(delta: number): void {
    this.speed = THREE.MathUtils.damp(this.speed, 0, 8, delta);
  }

  private showGait(rig: BonkieRig): void {
    if (this.stateValue !== 'fighting' || this.tauntTime > 0) return;
    const { clipSpeed } = BONKIES;
    const { runFrom } = BONKIES.speed;
    if (this.speed < Bonkie.WALK_FROM)
      rig.play('Idle', { isLoop: true, fade: 0.2 });
    else if (this.speed < runFrom)
      rig.play('Walk', {
        isLoop: true,
        fade: 0.2,
        speed: this.speed / clipSpeed.walk,
      });
    else
      rig.play('Run', {
        isLoop: true,
        fade: 0.2,
        speed: this.speed / clipSpeed.run,
      });
  }

  private turnTo(to: NavPoint, delta: number): void {
    this.turnBy(this.angleTo(to), delta);
  }

  private stopSpin(): void {
    if (!this.hasTurned) this.spin = 0;
  }

  private turnBy(angle: number, delta: number): void {
    this.hasTurned = true;
    if (delta <= 0) return;
    const { turnRate, steady } = BONKIES;
    const left = angle / delta;
    const wanted = THREE.MathUtils.clamp(left, -turnRate, turnRate);
    this.spin = THREE.MathUtils.damp(this.spin, wanted, steady.spin, delta);
    const isPast =
      this.spin * angle > 0 && Math.abs(this.spin) > Math.abs(left);
    if (isPast) this.spin = left;
    this.agent.yaw += this.spin * delta;
  }

  private angleTo(to: NavPoint): number {
    return shortestAngle(
      this.agent.yaw,
      Math.atan2(to.x - this.x, to.z - this.z),
    );
  }

  private distanceTo(to: NavPoint): number {
    return Math.hypot(to.x - this.x, to.z - this.z);
  }

  private findCore(x = this.x, z = this.z): void {
    const { target, shield } = this.quarry;
    const { position, facing } = target;
    const half = shield()?.halfLength ?? 0;
    const along = THREE.MathUtils.clamp(
      (x - position.x) * Math.sin(facing) + (z - position.z) * Math.cos(facing),
      -half,
      half,
    );
    this.core.x = position.x + Math.sin(facing) * along;
    this.core.z = position.z + Math.cos(facing) * along;
  }

  private say(
    name:
      | 'bonkie_claw'
      | 'bonkie_growl'
      | 'bonkie_hit'
      | 'bonkie_rattle'
      | 'bonkie_rise'
      | 'bonkie_shatter'
      | 'bonkie_swing',
  ): void {
    const { x, z } = this;
    this.stage.sound.play(name, { position: { x, y: this.middle, z } });
  }
}
