import * as THREE from 'three';
import { BONKIES } from '../../../Config/bonkies';
import { CHESTS } from '../../../Config/chests';
import { HEALTH_BAR } from '../../../Config/healthBar';
import type { AimSight, Huntable, HuntHit } from '../../../Types/archery';
import type {
  BonkieBeaten,
  BonkieNest,
  BonkieQuarry,
  BonkieSpot,
  BonkiesEvents,
  BonkiesSave,
  BonkiesSetup,
} from '../../../Types/bonkies';
import type { NavPoint } from '../../../Types/navigation';
import type { SwordBlow } from '../../../Types/sword';
import type {
  FoeAim,
  FoeLook,
  FoeSpot,
  PetLure,
  WolfBlow,
} from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import { sightGap } from '../../Systems/Archery/sightGap';
import { shortestAngle } from '../../Utils/angle';
import HealthBars from '../Animals/HealthBars';
import BoneDrops from './BoneDrops';
import Bonkie from './Bonkie';
import BonkieDust from './BonkieDust';
import BonkieRig from './BonkieRig';
import BonkieTemplate from './BonkieTemplate';

interface Nest {
  readonly chest: BonkieSpot;
  readonly id: string;
  readonly wakeWithin: number;
  readonly rises: readonly BonkieSpot[];
  readonly bonkies: readonly [Bonkie, Bonkie];
  wait: number; // until the next one may rise
  lostTime: number; // Inyo out of reach
  hasDowned: boolean; // Inyo fell and has not hit back since
}

export default class Bonkies implements Huntable {
  private static readonly MAX_DELTA = 0.1;
  private static readonly RIGS = 2; // only one pair is ever out
  private static readonly SHAPE_SLOTS = 16; // hit codes pack his index over this many shapes
  private static readonly BODY = 0.35;
  private static readonly REACH_HEIGHT = 2.5;
  private static readonly SIGHT_RADIUS = 0.8;
  private static readonly ARROW_SEAT_DEPTH = 0.1;
  private static readonly EDGE_REACH = 1.7; // from Inyo to the nearest ground they can walk to, close enough to hit her from there
  private static readonly MATE_GAP = 2.5;

  private readonly setup: BonkiesSetup;
  private readonly template: BonkieTemplate;
  private readonly dust: BonkieDust;
  private readonly rigs: readonly BonkieRig[];
  private readonly drops: BoneDrops;
  private readonly healthBars: HealthBars;
  private readonly nests: readonly Nest[];
  private readonly bonkies: readonly Bonkie[];
  private readonly beatenAt: Map<number, number>; // his index → game hours
  private readonly near: NavPoint;
  private readonly sightPoint: THREE.Vector3;
  private readonly scaleOut: THREE.Vector3;
  private lure: PetLure | null;
  private held: Bonkie | null; // by a pet, he fights it in place of Inyo

  public readonly hitEffect = 'none';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = Bonkies.ARROW_SEAT_DEPTH;
  public readonly events: EventEmitter<BonkiesEvents>;
  public locked: FoeSpot | null; // the one the next attack should hit
  public sight: AimSight | null; // while the bow is aimed

  public constructor(setup: BonkiesSetup) {
    const { scene, heightField, model, weapon, clods, save } = setup;
    this.setup = setup;
    this.events = new EventEmitter();
    this.template = new BonkieTemplate(model);
    this.dust = new BonkieDust(scene, clods);
    this.rigs = Array.from(
      { length: Bonkies.RIGS },
      () =>
        new BonkieRig(
          scene,
          this.template,
          this.dust,
          (x, z) => heightField.getHeight(x, z),
          setup.snowLift,
        ),
    );
    this.drops = new BoneDrops({
      scene,
      heightField,
      model: weapon,
      isOwned: setup.hasBone,
      snowLift: setup.snowLift,
    });
    this.healthBars = new HealthBars(scene, HEALTH_BAR);
    this.beatenAt = new Map(save.beaten.map(({ index, at }) => [index, at]));
    this.near = { x: 0, z: 0 };
    this.sightPoint = new THREE.Vector3();
    this.scaleOut = new THREE.Vector3();
    this.lure = null;
    this.held = null;
    this.locked = null;
    this.sight = null;
    this.nests = BONKIES.nests.map((nest, i) => this.createNest(nest, i));
    this.bonkies = this.nests.flatMap(({ bonkies }) => bonkies);
    for (const bonkie of this.bonkies)
      if (this.beatenAt.has(bonkie.index)) bonkie.setBeaten(true);
  }

  public get weapons(): BoneDrops {
    return this.drops;
  }

  public get roots(): readonly THREE.Object3D[] {
    return [...this.bodies, ...this.debris];
  }

  public get bodies(): readonly THREE.Object3D[] {
    return [...this.rigs.flatMap(({ roots }) => roots), this.drops.group];
  }

  public get debris(): readonly THREE.Object3D[] {
    return this.dust.roots;
  }

  public get isFighting(): boolean {
    return this.bonkies.some(
      ({ state, isUp }) => isUp || state === 'rising' || state === 'dying',
    );
  }

  public get marked(): FoeSpot | null {
    return this.locked ?? this.sighted();
  }

  public get saveState(): BonkiesSave {
    return {
      beaten: [...this.beatenAt].map(
        ([index, at]): BonkieBeaten => ({
          index,
          at,
        }),
      ),
    };
  }

  public forEachUp(visit: (x: number, y: number, z: number) => void): void {
    for (const { x, y, z, isUp } of this.bonkies) if (isUp) visit(x, y, z);
  }

  public setLure(lure: PetLure): void {
    this.lure = lure;
  }

  public hold(bonkie: Bonkie | null, quarry: BonkieQuarry | null): void {
    const { held } = this;
    if (bonkie === held || held?.state === 'attacking') return;
    held?.goFor(null);
    this.held = null;
    if (!bonkie || !quarry || bonkie.state === 'attacking') return;
    bonkie.goFor(quarry);
    this.held = bonkie;
  }

  public foeFor(look: FoeLook, aim: FoeAim): Bonkie | null {
    const best = this.nearestFoe(look, aim, null);
    if (!best || best === look.last || !this.lure?.isPulled(best)) return best;
    return this.nearestFoe(look, aim, best) ?? best;
  }

  public find(spot: FoeSpot): Bonkie | null {
    return this.bonkies.find((bonkie) => bonkie === spot) ?? null;
  }

  public hitBy(blow: number): readonly Bonkie[] {
    return this.bonkies.filter((bonkie) => bonkie.wasHitBy(blow));
  }

  public forEachStanding(visit: (bonkie: Bonkie) => void): void {
    for (const bonkie of this.bonkies) if (bonkie.isUp) visit(bonkie);
  }

  public bite(bonkie: Bonkie, blow: WolfBlow): void {
    if (bonkie.takeBlow(blow)) this.noteHit(bonkie);
  }

  public strike(blow: WolfBlow | SwordBlow): void {
    for (const bonkie of this.bonkies) {
      if (!bonkie.isUp) continue;
      if (Math.abs(bonkie.y - blow.y) > Bonkies.REACH_HEIGHT) continue;
      const distance = Math.hypot(blow.x - bonkie.x, blow.z - bonkie.z);
      if (distance > blow.radius + Bonkies.BODY) continue;
      if (bonkie.takeBlow(blow)) this.noteHit(bonkie);
    }
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const { index, isUp, body } of this.bonkies) {
      if (!isUp || !body) continue;
      const struck = body.hitBy(origin, direction, length, this.sightPoint);
      if (!struck || (found && struck.distance >= hit.distance)) continue;
      found = true;
      hit.index = index * Bonkies.SHAPE_SLOTS + struck.shape;
      hit.distance = struck.distance;
      hit.point.copy(this.sightPoint);
    }
    return found;
  }

  public kill(code: number): void {
    const bonkie = this.decode(code);
    if (!bonkie?.isUp) return;
    const isHead =
      bonkie.body?.isHeadShape(code % Bonkies.SHAPE_SLOTS) ?? false;
    bonkie.takeArrow(isHead);
    this.noteHit(bonkie);
  }

  public getPose(
    code: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const bonkie = this.decode(code);
    const isWhole = bonkie?.isUp === true || bonkie?.state === 'dying';
    const bone = bonkie?.body?.shapeBone(code % Bonkies.SHAPE_SLOTS);
    if (!isWhole || !bone) return -1;
    bone.matrixWorld.decompose(position, quaternion, this.scaleOut);
    return 1;
  }

  public groundAt(x: number, z: number): number {
    return this.setup.heightField.getHeight(x, z);
  }

  public hideHealthBars(): void {
    this.healthBars.hide();
  }

  public bringBack(): void {
    this.beatenAt.clear();
    for (const bonkie of this.bonkies)
      if (bonkie.state === 'beaten') bonkie.setBeaten(false);
    this.events.emit('changed');
  }

  public update(delta: number, night: number): void {
    const step = Math.min(delta, Bonkies.MAX_DELTA);
    for (const nest of this.nests) this.updateNest(nest, step);
    for (const bonkie of this.bonkies) bonkie.update(step, night);
    this.dust.update(step);
    this.drops.update(step, this.dust);
    this.updateHealthBars(step);
  }

  public destroy(): void {
    for (const rig of this.rigs) rig.destroy();
    this.dust.destroy();
    this.drops.destroy();
    this.template.destroy();
    this.healthBars.destroy();
    this.events.destroy();
  }

  private createNest(
    { chest, wakeWithin, rises }: BonkieNest,
    order: number,
  ): Nest {
    const spot = CHESTS.spots.find(({ id }) => id === chest);
    if (!spot) throw new Error(`No chest "${chest}" for the Bonkies`);
    const create = (place: number): Bonkie =>
      new Bonkie(
        order * 2 + place,
        rises[place] ?? spot,
        this.setup,
        this.noteBeaten,
      );
    const first = create(0);
    const second = create(1);
    first.mate = second;
    second.mate = first;
    return {
      chest: { x: spot.x, z: spot.z },
      id: chest,
      wakeWithin,
      rises,
      bonkies: [first, second],
      wait: 0,
      lostTime: 0,
      hasDowned: false,
    };
  }

  private decode(code: number): Bonkie | null {
    return this.bonkies[Math.floor(code / Bonkies.SHAPE_SLOTS)] ?? null;
  }

  private noteHit(bonkie: Bonkie): void {
    const nest = this.nests.find(({ bonkies }) => bonkies.includes(bonkie));
    if (nest) nest.hasDowned = false;
  }

  private updateNest(nest: Nest, delta: number): void {
    const { target } = this.setup;
    const { chest, bonkies } = nest;
    const { position } = target;
    const distance = Math.hypot(position.x - chest.x, position.z - chest.z);
    nest.wait = Math.max(0, nest.wait - delta);
    const isOut = bonkies.some((bonkie) => bonkie.isOut);
    if (isOut) this.watch(nest, distance, delta);
    else if (nest.hasDowned) this.reset(nest);
    else if (distance > BONKIES.returnBeyond) this.bringBackRested(nest);
    if (distance > (isOut ? BONKIES.leash : nest.wakeWithin)) return;
    if (nest.wait > 0 || target.isDowned || !this.setup.mayRise()) return;
    if (nest.bonkies.some(({ state }) => state === 'digging')) return;
    if (!nest.bonkies.some(({ state }) => state === 'buried')) return;
    if (this.canReachInyo(nest)) this.riseNext(nest);
  }

  private watch(nest: Nest, distance: number, delta: number): void {
    const { isDowned } = this.setup.target;
    if (isDowned) {
      nest.hasDowned = true;
      nest.lostTime = 0;
      return;
    }
    const isLost = !this.canReachInyo(nest);
    nest.lostTime = isLost ? nest.lostTime + delta : 0;
    const isOver =
      distance > BONKIES.leash || nest.lostTime > BONKIES.lostAfter;
    if (isOver) {
      nest.wait = BONKIES.digRest;
      for (const bonkie of nest.bonkies) bonkie.digIn();
      return;
    }
    this.pickAttacker(nest);
  }

  private canReachInyo({ bonkies }: Nest): boolean {
    const { target, heightField, navGrid, shield } = this.setup;
    const { x, y, z } = target.position;
    if (target.isInBoat || target.isSwimming) return false;
    const isHigh =
      !shield() && y - heightField.getHeight(x, z) > BONKIES.climbHeight;
    if (isHigh && !target.isGliding) return false;
    const { home } = bonkies[0];
    const region = navGrid.regionAt(home.x, home.z);
    const { near } = this;
    const isNear = navGrid.nearestWalkable(
      x,
      z,
      region,
      near,
      BONKIES.smash.within,
      0,
      navGrid.islandAt(home.x, home.z),
    );
    return isNear && Math.hypot(near.x - x, near.z - z) < Bonkies.EDGE_REACH;
  }

  private nearestFoe(
    { x, y, z, heading, last }: FoeLook,
    { within, arc, close, keep, heightGap }: FoeAim,
    except: Bonkie | null,
  ): Bonkie | null {
    let best: Bonkie | null = null;
    let bestDistance = Infinity;
    for (const bonkie of this.bonkies) {
      if (bonkie === except) continue;
      if (!bonkie.isUp || Math.abs(bonkie.y - y) > heightGap) continue;
      const distance = Math.hypot(bonkie.x - x, bonkie.z - z);
      if (distance > within) continue;
      const side =
        heading === null
          ? 0
          : shortestAngle(heading, Math.atan2(bonkie.x - x, bonkie.z - z));
      if (distance > close && Math.abs(side) > arc) continue;
      const rank = distance - (last === bonkie ? keep : 0);
      if (rank >= bestDistance) continue;
      bestDistance = rank;
      best = bonkie;
    }
    return best;
  }

  private takeTurns({ bonkies }: Nest): void {
    for (const bonkie of bonkies) {
      if (!bonkie.isUp || bonkie.state === 'attacking') continue;
      if (bonkie.isAttacker && !bonkie.isTurnOver) continue;
      if (bonkie === this.held) bonkie.takeTurn();
      else bonkie.takeTurn(BONKIES.mateWait);
    }
  }

  private pickAttacker(nest: Nest): void {
    const { bonkies } = nest;
    if (this.held && bonkies.includes(this.held)) {
      this.takeTurns(nest);
      return;
    }
    const up = bonkies.filter((bonkie) => bonkie.isUp);
    if (up.some(({ state }) => state === 'attacking')) return;
    const current = up.find(({ isAttacker }) => isAttacker);
    const fought = up.find((bonkie) => bonkie === this.locked);
    if (current && (fought ? fought === current : !current.isTurnOver)) return;
    const next =
      fought ??
      up.find((bonkie) => bonkie !== current && bonkie.state === 'fighting') ??
      current ??
      this.nearestOf(up);
    for (const bonkie of bonkies) bonkie.isAttacker = false;
    next?.takeTurn();
  }

  private nearestOf(up: readonly Bonkie[]): Bonkie | null {
    const { position } = this.setup.target;
    let nearest: Bonkie | null = null;
    let least = Infinity;
    for (const bonkie of up) {
      const distance = Math.hypot(bonkie.x - position.x, bonkie.z - position.z);
      if (distance >= least) continue;
      least = distance;
      nearest = bonkie;
    }
    return nearest;
  }

  private riseNext(nest: Nest): void {
    const next = nest.bonkies.find(({ state }) => state === 'buried');
    const rig = this.rigs.find((each) =>
      this.bonkies.every(({ body }) => body !== each),
    );
    if (!next || !rig) return;
    const at = this.riseSpot(next, nest);
    if (!at) return;
    next.rise(rig, this.dust, at);
    nest.wait = BONKIES.riseApart;
  }

  private riseSpot({ mate }: Bonkie, { rises }: Nest): BonkieSpot | null {
    let best: BonkieSpot | null = null;
    let least = Infinity;
    for (const spot of rises) {
      const isNearMate =
        mate?.isOut === true &&
        Math.hypot(spot.x - mate.x, spot.z - mate.z) < Bonkies.MATE_GAP;
      const rank = this.rankRise(spot);
      if (isNearMate || rank >= least) continue;
      least = rank;
      best = spot;
    }
    return best;
  }

  private rankRise({ x, z }: BonkieSpot): number {
    const { position, facing } = this.setup.target;
    const { riseGap, riseBehind } = BONKIES;
    const alongX = x - position.x;
    const alongZ = z - position.z;
    const distance = Math.hypot(alongX, alongZ);
    if (distance < riseGap) return Infinity;
    const isAhead = alongX * Math.sin(facing) + alongZ * Math.cos(facing) > 0;
    return isAhead ? distance : distance + riseBehind;
  }

  private bringBackRested({ bonkies }: Nest): void {
    const now = this.setup.gameHours();
    let hasReturned = false;
    for (const bonkie of bonkies) {
      const at = this.beatenAt.get(bonkie.index);
      if (at === undefined || now - at < BONKIES.returnHours) continue;
      this.beatenAt.delete(bonkie.index);
      bonkie.setBeaten(false);
      hasReturned = true;
    }
    if (hasReturned) this.events.emit('changed');
  }

  private reset(nest: Nest): void {
    nest.hasDowned = false;
    if (nest.bonkies.every(({ state }) => state === 'beaten')) return;
    for (const bonkie of nest.bonkies) {
      this.beatenAt.delete(bonkie.index);
      bonkie.setBeaten(false);
    }
    this.events.emit('changed');
  }

  private updateHealthBars(delta: number): void {
    const target = this.marked;
    for (const bonkie of this.bonkies) {
      const { index, head, isUp, state, share } = bonkie;
      if (!head || (!isUp && state !== 'dying')) continue;
      const mark = bonkie === target ? 'locked' : 'hunting';
      this.healthBars.show(index, head, share, mark);
    }
    this.healthBars.update(delta);
  }

  private sighted(): Bonkie | null {
    const { sight, sightPoint } = this;
    if (!sight) return null;
    let best: Bonkie | null = null;
    let bestGap = Infinity;
    for (const bonkie of this.bonkies) {
      if (!bonkie.isUp) continue;
      sightPoint.set(bonkie.x, bonkie.middle, bonkie.z);
      const gap = sightGap(sight, sightPoint, Bonkies.SIGHT_RADIUS);
      if (gap >= bestGap) continue;
      bestGap = gap;
      best = bonkie;
    }
    return best;
  }

  private readonly noteBeaten = (bonkie: Bonkie, club: THREE.Matrix4): void => {
    this.beatenAt.set(bonkie.index, this.setup.gameHours());
    this.drops.drop(club, bonkie.yaw);
    const nest = this.nests.find(({ bonkies }) => bonkies.includes(bonkie));
    if (nest?.bonkies.every(({ index }) => this.beatenAt.has(index)))
      this.events.emit('cleared', { chest: nest.id });
    this.events.emit('changed');
  };
}
