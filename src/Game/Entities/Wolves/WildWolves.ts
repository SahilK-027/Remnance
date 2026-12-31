import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { FIRE } from '../../../Config/fire';
import { HEALTH_BAR } from '../../../Config/healthBar';
import { WOLF_STATE, WOLVES } from '../../../Config/wolves';
import type { AimSight, HuntHit } from '../../../Types/archery';
import type { SoundPlayer } from '../../../Types/audio';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type { HeightSource } from '../../../Types/navigation';
import type { SnowLift } from '../../../Types/trails';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import type {
  FoeAim,
  FoeLook,
  FoeSpot,
  PetLure,
  Wolf,
  WolfBlow,
  WolfCoat,
  WolfCompanion,
  WolfContact,
  WolfDownedSave,
  WolfFightSave,
  WolfHolder,
  WolfInit,
  WolfPack,
  WolfPose,
  WolfQuarry,
  WolfSenses,
  WolfSpotSave,
  WolfState,
  WolfTarget,
  WolvesEvents,
  WolvesSetup,
} from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import { createStateClock, enterState } from '../../Sim/Behaviour/stateMachine';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import PathFinder from '../../Sim/Navigation/PathFinder';
import Steering from '../../Sim/Navigation/Steering';
import { sightGap } from '../../Systems/Archery/sightGap';
import { shortestAngle } from '../../Utils/angle';
import { nightShare } from '../../Utils/nightShare';
import type HeightField from '../../World/Terrain/HeightField';
import HealthBars from '../Animals/HealthBars';
import { standOff } from '../Animals/standOff';
import ScaredWolves from './ScaredWolves';
import WolfBrain from './WolfBrain';
import WolfDens from './WolfDens';
import WolfRig from './WolfRig';
import WolfTemplate from './WolfTemplate';

export default class WildWolves implements Burnable, WarmUpTarget {
  private static readonly MAX_WOLVES = 32; // hit codes pack the wolf index in this many slots
  private static readonly SLUMP_FADE = 0.6;
  private static readonly LYING_LIFT = 0.4; // share of the standing height
  private static readonly BONE_SLOTS = 256;
  private static readonly SAVE_PREFIX = 'wolf:';
  private static readonly PACK_FIELDS = { region: 0, x: 1, z: 2, guard: 3 };
  private static readonly WOLF_FIELDS = {
    pack: 0,
    mate: 1,
    extra: 2,
    region: 3,
    homeX: 4,
    homeZ: 5,
    yaw: 6,
    bold: 7,
    sly: 8,
    flank: 9,
    circleDirection: 10,
    shoreSide: 11,
    side: 12,
    hunger: 13,
    coat: 14, // 0 brown, 1 grey, below 0 not built yet
    size: 15,
  };
  private static readonly REACH_HEIGHT = 2.5;
  private static readonly SPEED_EASE = 0.25;
  private static readonly SPEED_CAP = 40;
  private static readonly FACING_RATE = 1.6; // turn speed the planning copy of her facing turns at
  private static readonly WAIT_CHECK = 1;
  private static readonly SIGHT_HEIGHT = 0.6;
  private static readonly SIGHT_RADIUS = 0.8;
  private static readonly SLOPE_PITCH = 0.5;
  private static readonly REST_ROLL = 0.4;
  private static readonly EASE = 0.15;
  private static readonly LIFT_EASE = 0.25;
  private static readonly LIFT_RANGE = { min: -0.3, max: 0.8 };
  private static readonly KIRO_INDEX = 31; // past every den wolf, never an arrow target
  private static readonly ARROW_SEAT_DEPTH = 0.14;

  private readonly config = WOLVES.wild;
  private readonly heightField: HeightField;
  private readonly grid: NavGrid;
  private readonly template: WolfTemplate;
  private readonly sound: SoundPlayer;
  private readonly target: WolfTarget;
  private readonly senses: WolfSenses;
  private readonly kiro: WolfQuarry;
  private readonly bloodPools: BloodPoolSpawner;
  private readonly snowLift: SnowLift;
  private readonly camera: THREE.Camera;
  private readonly brown: THREE.Texture;
  private readonly grey: THREE.Texture;
  private readonly waterLevel: number;
  private readonly hour: () => number;
  private readonly gameHours: () => number;
  private readonly sunrise: number;
  private readonly sunset: number;
  private readonly isAiming: () => boolean;
  private readonly prey: WolvesSetup['prey'];
  private readonly shield: WolvesSetup['shield'];
  private readonly pawSink: WolvesSetup['pawSink'];
  private readonly attachFog: WolvesSetup['attachFog'];
  private readonly wolves: Wolf[];
  private readonly packs: WolfPack[];
  private readonly dens: WolfDens;
  private readonly healthBars: HealthBars;
  private readonly scared: ScaredWolves;
  private readonly sightPoint: THREE.Vector3;
  private readonly cooldownUntil: Map<number, number>; // wolf → epoch ms it respawns
  private readonly scaleOut: THREE.Vector3;
  private onPack: WolfPack | null;
  private warm: Wolf | null; // shown through the loader's warm compile
  private isSpawnCleared: boolean;
  private glow: number;
  private waitCheck: number;
  private companion: WolfCompanion | null;
  private lure: PetLure | null;
  private kiroBrain: WolfBrain | null;
  private readonly isGuarded: (region: number) => boolean;
  private readonly isSentryOut: () => boolean;
  private readonly isPlaying: () => boolean;

  public readonly burnLook = FIRE.animals.looks.wolf;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = true;
  public readonly arrowSeatDepth = WildWolves.ARROW_SEAT_DEPTH;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<WolvesEvents>;
  public readonly brain: WolfBrain;
  public locked: FoeSpot | null; // the wolf the next attack should hit
  public sight: AimSight | null; // while the bow is aimed
  public isKiroTamed: boolean;
  public kiroCoat: WolfCoat | null;
  public arePacksOut: boolean; // every hidden wolf is out, whatever its condition
  public frame: number;

  public constructor(setup: WolvesSetup) {
    this.sound = setup.sound;
    this.heightField = setup.heightField;
    this.grid = setup.navGrid;
    this.target = setup.target;
    this.bloodPools = setup.bloodPools;
    this.snowLift = setup.snowLift;
    this.camera = setup.camera;
    this.brown = setup.brown;
    this.grey = setup.grey;
    this.waterLevel = setup.waterLevel;
    this.hour = setup.hour;
    this.gameHours = setup.gameHours;
    this.sunrise = setup.sunrise;
    this.sunset = setup.sunset;
    this.isAiming = setup.isAiming;
    this.prey = setup.prey;
    this.pawSink = setup.pawSink;
    this.attachFog = setup.attachFog;
    this.template = new WolfTemplate(
      setup.model.scene,
      setup.model.animations,
      WOLVES.length,
    );
    this.template.addClips(setup.kiroClips.animations);
    this.senses = {
      x: 0,
      y: 0,
      z: 0,
      region: -1,
      isPresent: false,
      isReachable: false,
      isDowned: false,
      speed: 0,
      velocityX: 0,
      velocityZ: 0,
      facing: 0,
      facingSlow: Number.NaN,
      facingX: 0,
      facingZ: 1,
      previousX: Number.NaN,
      previousZ: Number.NaN,
      night: 0,
      shot: false,
      impact: false,
      impactX: 0,
      impactZ: 0,
      aimed: (wolf) => this.aimedAt(wolf),
    };
    this.kiro = {
      x: 0,
      y: 0,
      z: 0,
      region: -1,
      isPresent: false,
      isReachable: false,
      isDowned: false,
      speed: 0,
      velocityX: 0,
      velocityZ: 0,
      facing: 0,
      facingSlow: 0,
      facingX: 0,
      facingZ: 1,
    };
    this.shield = setup.shield;
    this.brain = this.createBrain(setup.navGrid, setup.heightField);
    this.scared = new ScaredWolves(this.brain, this.senses);
    this.events = new EventEmitter();
    this.brain.onBite = () => {
      this.events.emit('bit');
    };
    this.root = new THREE.Group();
    this.root.name = 'WildWolves';
    this.wolves = [];
    this.packs = [];
    this.healthBars = new HealthBars(setup.scene, HEALTH_BAR);
    this.cooldownUntil = new Map();
    this.scaleOut = new THREE.Vector3();
    this.onPack = null;
    this.warm = null;
    this.isSpawnCleared = false;
    this.glow = -1;
    this.waitCheck = 0;
    this.companion = null;
    this.lure = null;
    this.kiroBrain = null;
    this.locked = null;
    this.sight = null;
    this.sightPoint = new THREE.Vector3();
    this.isKiroTamed = setup.isKiroTamed;
    this.isGuarded = setup.isGuarded;
    this.isSentryOut = setup.isSentryOut;
    this.isPlaying = setup.isPlaying;
    this.kiroCoat = setup.kiroCoat;
    this.arePacksOut = false;
    this.frame = 0;
    this.createPacks(setup);
    this.dens = this.createDens();
    this.restoreCooldowns(setup.cooldowns);
    for (const saved of setup.downed) this.restoreDowned(saved);
    this.restoreFights(setup.fights);
    this.warm =
      this.wolves.find(
        (wolf) => wolf.clock.state !== WOLF_STATE.gone && wolf.rig,
      ) ?? null;
    if (this.warm) {
      this.applyTransform(this.warm);
      this.show(this.warm, true);
    }
    setup.scene.add(this.root);
  }

  public get wolfCount(): number {
    return this.wolves.length;
  }

  public get packCount(): number {
    return this.packs.length;
  }

  public get shownWolves(): number {
    return this.wolves.filter((wolf) => wolf.isShown).length;
  }

  public get huntingWolves(): number {
    return this.wolves.filter(
      (wolf) => wolf.isShown && WolfBrain.isHunting(wolf.clock.state),
    ).length;
  }

  public get isHuntingInyo(): boolean {
    return this.wolves.some(
      (wolf) =>
        wolf.isShown && WolfBrain.isHunting(wolf.clock.state) && !wolf.isOnKiro,
    );
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${WildWolves.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    const bodies: THREE.Object3D[] = [];
    for (const wolf of this.wolves) if (wolf.rig) bodies.push(wolf.rig.holder);
    return bodies;
  }

  public get inyo(): Readonly<WolfSenses> {
    return this.senses;
  }

  public get eyeGlow(): number {
    return this.glow < 0 ? WOLVES.eyeGlow.day : this.glow;
  }

  public get onScreen(): readonly Wolf[] {
    return this.onPack?.members ?? [];
  }

  public get marked(): FoeSpot | null {
    return this.locked ?? this.sighted();
  }

  public get tameable(): Wolf | null {
    if (this.isKiroTamed) return null;
    const { x, z } = this.senses;
    let nearest: Wolf | null = null;
    let least = Infinity;
    for (const wolf of this.wolves) {
      if (wolf.clock.state !== WOLF_STATE.downed || wolf.isRising) continue;
      const distance = Math.hypot(wolf.x - x, wolf.z - z);
      if (distance >= least) continue;
      least = distance;
      nearest = wolf;
    }
    return nearest;
  }

  public get downed(): readonly WolfDownedSave[] {
    const saved: WolfDownedSave[] = [];
    for (const wolf of this.wolves) {
      const { rig } = wolf;
      if (!rig || wolf.clock.state !== WOLF_STATE.downed || wolf.isRising)
        continue;
      saved.push({ ...this.spotSave(wolf, rig), at: wolf.downedAt });
    }
    return saved;
  }

  public get fights(): readonly WolfFightSave[] {
    const saved: WolfFightSave[] = [];
    for (const wolf of this.wolves) {
      const { rig, hp, chips, kiroHits } = wolf;
      if (!rig || !WolfBrain.isHunting(wolf.clock.state)) continue;
      saved.push({
        ...this.spotSave(wolf, rig),
        mountHits: this.config.hp - hp,
        chips,
        kiroHits,
      });
    }
    return saved;
  }

  public setCompanion(companion: WolfCompanion | null): void {
    this.companion = companion;
    this.brain.companion = companion;
    if (this.kiroBrain) this.kiroBrain.companion = companion;
  }

  public setLure(lure: PetLure): void {
    this.lure = lure;
    this.brain.lure = lure;
    if (this.kiroBrain) this.kiroBrain.lure = lure;
  }

  public createKiroBrain(grid: NavGrid, ground: HeightSource): WolfBrain {
    const brain = this.createBrain(grid, ground);
    brain.companion = this.companion;
    brain.lure = this.lure;
    this.kiroBrain = brain;
    return brain;
  }

  public endWaiting(): void {
    for (const wolf of this.wolves) {
      if (wolf.clock.state !== WOLF_STATE.downed || wolf.isRising) continue;
      if (wolf.isShown) this.slump(wolf);
      else this.remove(wolf);
    }
  }

  public noteShot(): void {
    this.senses.shot = true;
  }

  public noteImpact(point: THREE.Vector3): void {
    this.senses.impact = true;
    this.senses.impactX = point.x;
    this.senses.impactZ = point.z;
  }

  public burnIndex(huntIndex: number): number {
    return this.decode(huntIndex)?.index ?? -1;
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const wolf of this.wolves)
      if (wolf.isShown && WolfBrain.isAlive(wolf.clock.state))
        visit(wolf.index, wolf);
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const wolf = this.wolves[index];
    if (!wolf?.rig || !wolf.isShown) return false;
    const { state } = wolf.clock;
    if (state === WOLF_STATE.fade || state === WOLF_STATE.gone) return false;
    out.isAlive = WolfBrain.isAlive(state);
    const lift = out.isAlive ? 1 : WildWolves.LYING_LIFT;
    out.centre.set(
      wolf.x,
      wolf.y + wolf.air + wolf.rig.bodyHeight * lift,
      wolf.z,
    );
    out.yaw = wolf.agent.yaw;
    out.scale = wolf.rig.sizeScale;
    return true;
  }

  public panic(index: number): void {
    const wolf = this.wolves[index];
    if (wolf) this.brain.panic(wolf);
  }

  public scorch(index: number): void {
    const wolf = this.wolves[index];
    if (!wolf || !WolfBrain.isAlive(wolf.clock.state)) return;
    wolf.hp -= FIRE.animals.wolfDamage;
    if (wolf.hp <= 0) this.down(wolf);
    else this.brain.panic(wolf);
  }

  public hideHealthBars(): void {
    this.healthBars.hide();
  }

  public setWarmUp(stage: WarmUpStage): void {
    const wolf = this.wolves.find((each) => each.rig);
    if (!wolf?.rig) return;
    const on = stage !== 'off';
    if (on && !wolf.rig.holder.parent) this.root.add(wolf.rig.holder);
    else if (!on && !wolf.isShown) wolf.rig.holder.removeFromParent();
    wolf.rig.uniforms.uCutOn.value = stage === 'dissolve' ? 1 : 0;
    this.healthBars.setWarmUp(on);
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const wolf of this.wolves) {
      if (
        !wolf.isShown ||
        wolf.clock.state !== WOLF_STATE.dead ||
        wolf.isLooted
      )
        continue;
      visit(wolf.x, wolf.y, wolf.z);
    }
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    nearest.isLooted = true;
    enterState(nearest.clock, WOLF_STATE.fade);
    nearest.fadeDuration = this.config.lootFadeTime;
    nearest.timer = this.config.lootFadeTime;
    nearest.generation++;
    this.events.emit('meatPicked');
    return true;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const wolf of this.wolves) {
      const rig = wolf.rig;
      const { state } = wolf.clock;
      if (
        !rig ||
        !wolf.isShown ||
        state === WOLF_STATE.downed ||
        state > WOLF_STATE.dead
      )
        continue;
      const radius = rig.length * 0.8;
      const offsetX = wolf.x - origin.x;
      const offsetY = wolf.y + rig.bodyHeight - origin.y;
      const offsetZ = wolf.z - origin.z;
      const along =
        offsetX * direction.x + offsetY * direction.y + offsetZ * direction.z;
      const aside =
        offsetX * offsetX +
        offsetY * offsetY +
        offsetZ * offsetZ -
        along * along;
      if (aside > radius * radius || along < -radius || along > length + radius)
        continue;
      const body = rig.raycastBody(origin, direction, length, this.frame);
      if (!body || body.bone < 0 || (found && body.distance >= hit.distance))
        continue;
      found = true;
      hit.index = this.encode(wolf, body.bone);
      hit.distance = body.distance;
      hit.point.copy(body.point);
    }
    return found;
  }

  public leadDistance(origin: THREE.Vector3, direction: THREE.Vector3): number {
    const { within, radius, time } = this.config.lead;
    let nearest = -1;
    let least = Infinity;
    for (const wolf of this.wolves) {
      const { rig } = wolf;
      if (!rig || !wolf.isShown || !WolfBrain.isAlive(wolf.clock.state))
        continue;
      const x = wolf.x - origin.x;
      const y = wolf.y + rig.bodyHeight - origin.y;
      const z = wolf.z - origin.z;
      const along = x * direction.x + y * direction.y + z * direction.z;
      if (along <= 0 || along > within) continue;
      const aside = Math.sqrt(
        Math.max(0, x * x + y * y + z * z - along * along),
      );
      if (aside > radius + wolf.speed * along * time || aside >= least)
        continue;
      least = aside;
      nearest = along;
    }
    return nearest;
  }

  public kill(index: number): void {
    const wolf = this.decode(index);
    if (!wolf?.rig) return;
    const bone = index % WildWolves.BONE_SLOTS;
    if (!WolfBrain.isAlive(wolf.clock.state)) return;
    const config = this.config;
    const inyo = this.senses;
    const isFight =
      wolf.pinTime > 0 ||
      (WolfBrain.isHunting(wolf.clock.state) &&
        Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z) <= config.cleanKillRange);
    if (isFight) {
      const isClean = wolf.rig.headBones.has(bone) || wolf.pinTime > 0;
      this.wound(wolf, isClean ? wolf.hp : 1);
      if (wolf.hp <= 0) {
        this.down(wolf);
        return;
      }
    } else {
      wolf.isGrazed = true;
      wolf.chips++;
      wolf.hasRetreated = true;
    }
    if (this.target.isInBoat) {
      this.brain.panic(wolf);
      return;
    }
    wolf.lostTime = 0;
    wolf.angry = isFight ? 10 : config.grazeAngry;
    wolf.aware = 1.2;
    wolf.calm = 0;
    wolf.baitTime = 0;
    const { state } = wolf.clock;
    const isStriking =
      state === WOLF_STATE.lunge || state === WOLF_STATE.windup;
    if (!isFight && isStriking) return;
    if (isFight || wolf.grazeTime <= 0) this.brain.flinch(wolf);
    else if (!WolfBrain.isHunting(state)) this.brain.stalk(wolf);
    if (!isFight) wolf.grazeTime = config.grazeFlinchGap;
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const wolf = this.decode(index);
    const { state } = wolf?.clock ?? { state: WOLF_STATE.gone };
    if (
      !wolf?.rig ||
      !wolf.isShown ||
      state === WOLF_STATE.fade ||
      state === WOLF_STATE.gone
    ) {
      return -1;
    }
    const bone = wolf.rig.skeletonBones[index % WildWolves.BONE_SLOTS];
    if (!bone) return -1;
    bone.matrixWorld.decompose(position, quaternion, this.scaleOut);
    return 1;
  }

  public list(): Record<string, unknown>[] {
    const inyo = this.target.position;
    return this.wolves.map((wolf) => ({
      index: wolf.index,
      region: wolf.region,
      pack: `${String(wolf.pack.index)}${wolf.pack.isGuard ? ' guard' : ''}#${String(wolf.mate)}`,
      state:
        WildWolves.stateName(wolf.clock.state) +
        (wolf.isExtra && !this.isExtraOut(wolf) ? ' (not out)' : ''),
      target: wolf.isOnKiro ? 'kiro' : 'inyo',
      kiroHits: wolf.kiroHits,
      shown: wolf.isShown,
      hp: wolf.hp,
      aware: Number(wolf.aware.toFixed(2)),
      bold: Number(wolf.bold.toFixed(2)),
      sly: Number(wolf.sly.toFixed(2)),
      route: wolf.routeOk,
      distance: Math.round(Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z)),
      home: [Math.round(wolf.homeX), Math.round(wolf.homeZ)],
    }));
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    const live = this.wolves.filter(
      (wolf) =>
        wolf.clock.state !== WOLF_STATE.gone &&
        (!wolf.isExtra || this.isExtraOut(wolf)),
    );
    return standOff(live, from, distance, this.heightField, out);
  }

  public isHunting(wolf: Wolf | null): boolean {
    return !!wolf?.isShown && WolfBrain.isHunting(wolf.clock.state);
  }

  public isThreat(wolf: Wolf | null): boolean {
    if (!wolf?.isShown) return false;
    const { state } = wolf.clock;
    return state === WOLF_STATE.alert || WolfBrain.isHunting(state);
  }

  public threat(x: number, z: number): Wolf | null {
    let best: Wolf | null = null;
    let bestDistance = Infinity;
    for (const wolf of this.onScreen) {
      if (!this.isThreat(wolf)) continue;
      const distance = (wolf.x - x) ** 2 + (wolf.z - z) ** 2;
      if (distance >= bestDistance) continue;
      bestDistance = distance;
      best = wolf;
    }
    return best;
  }

  public foeFor(look: FoeLook, aim: FoeAim): Wolf | null {
    const best = this.nearestFoe(look, aim, null);
    if (!best || best === look.last || !this.lure?.isPulled(best)) return best;
    return this.nearestFoe(look, aim, best) ?? best;
  }

  public find(spot: FoeSpot): Wolf | null {
    return this.wolves.find((wolf) => wolf === spot) ?? null;
  }

  public hitBy(blow: number): readonly Wolf[] {
    return this.wolves.filter(
      (wolf) => wolf.lastBlow === blow && this.isHunting(wolf),
    );
  }

  public forEachHunting(visit: (wolf: Wolf) => void): void {
    for (const wolf of this.wolves) if (this.isHunting(wolf)) visit(wolf);
  }

  public kiroBite(wolf: Wolf): boolean {
    return wolf.isShown && this.brain.kiroBite(wolf);
  }

  public dodgeSwing(): void {
    const { x, z } = this.senses;
    for (const wolf of this.wolves)
      if (wolf.isShown)
        this.brain.dodgeSwing(wolf, Math.hypot(wolf.x - x, wolf.z - z));
  }

  public strike(blow: WolfBlow): void {
    for (const wolf of this.wolves) {
      const { rig } = wolf;
      if (
        !rig ||
        !wolf.isShown ||
        !WolfBrain.isAlive(wolf.clock.state) ||
        wolf.lastBlow === blow.id ||
        Math.abs(wolf.y - blow.y) > WildWolves.REACH_HEIGHT
      )
        continue;
      const { yaw } = wolf.agent;
      const half = rig.headForward;
      const along = THREE.MathUtils.clamp(
        (blow.x - wolf.x) * Math.sin(yaw) + (blow.z - wolf.z) * Math.cos(yaw),
        -half,
        half,
      );
      const x = wolf.x + Math.sin(yaw) * along;
      const z = wolf.z + Math.cos(yaw) * along;
      if (Math.hypot(blow.x - x, blow.z - z) > blow.radius) continue;
      wolf.lastBlow = blow.id;
      if (!blow.isHarmless) this.wound(wolf, blow.hits);
      const isFinal = !blow.isHarmless && (wolf.hp <= 0 || wolf.pinTime > 0);
      this.events.emit('mauled', {
        x,
        y: wolf.y + rig.bodyHeight,
        z,
        yaw: blow.yaw,
        sound: blow.sound,
      });
      if (isFinal) this.down(wolf, blow);
      else this.brain.maul(wolf, blow);
    }
  }

  public coatTexture(coat: WolfCoat): THREE.Texture {
    return coat === 'grey' ? this.grey : this.brown;
  }

  public coatOf(texture: THREE.Texture): WolfCoat {
    return texture === this.grey ? 'grey' : 'brown';
  }

  public createKiroRig(coat: WolfCoat): WolfRig {
    return this.buildRig(this.coatTexture(coat), 1);
  }

  public createKiroBody(rig: WolfRig, x: number, z: number, yaw: number): Wolf {
    const pack: WolfPack = {
      index: -1,
      region: this.grid.regionAt(x, z),
      homeX: x,
      homeZ: z,
      isGuard: false,
      isSentry: false,
      isDen: false,
      members: [],
      isHunting: false,
      startCount: 1,
      attacker: null,
      kiroAttacker: null,
      leader: null,
      voiceTime: 0,
      attackGap: 0,
      isBroken: false,
    };
    const body = this.wolfRecord({
      index: WildWolves.KIRO_INDEX,
      pack,
      mate: 0,
      isExtra: false,
      region: pack.region,
      x,
      z,
      yaw,
      side: 1,
      bold: 0.5,
      sly: 0.5,
      flank: 1,
      circleDirection: 1,
      shoreSide: 1,
      hunger: 0,
      rig,
    });
    pack.members.push(body);
    return body;
  }

  public adoptTamed(): WolfPose | null {
    const wolf = this.tameable;
    const rig = wolf?.rig;
    if (!wolf || !rig) return null;
    wolf.generation++;
    wolf.pool = null;
    const pose: WolfPose = {
      x: wolf.x,
      y: wolf.y,
      z: wolf.z,
      yaw: wolf.agent.yaw,
      pitch: wolf.pitch,
      roll: wolf.roll,
      lift: wolf.lift,
      sizeScale: rig.sizeScale,
      coat: this.coatOf(rig.coat),
    };
    this.show(wolf, false);
    rig.play('Idle', { fade: 0 });
    rig.resetBend();
    wolf.hp = this.config.hp;
    wolf.x = wolf.homeX;
    wolf.z = wolf.homeZ;
    wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
    wolf.pitch = 0;
    wolf.roll = 0;
    wolf.lift = 0;
    wolf.isLying = false;
    wolf.lieTime = 0;
    enterState(wolf.clock, WOLF_STATE.gone);
    wolf.timer = this.config.respawnTime;
    this.setCooldown(wolf, this.config.respawnTime);
    return pose;
  }

  public recoat(): void {
    for (const wolf of this.wolves) {
      if ((wolf.isShown && wolf.clock.state !== WOLF_STATE.gone) || !wolf.rig)
        continue;
      wolf.rig.setCoat(this.pickCoat());
    }
  }

  public update(delta: number): void {
    if (this.wolves.length === 0) return;
    const step = Math.min(delta, this.config.maxDelta);
    this.frame++;
    this.brain.frame = this.frame;
    if (this.kiroBrain) this.kiroBrain.frame = this.frame;
    if (this.warm) {
      this.show(this.warm, false);
      this.warm = null;
    }
    this.sense(step);
    this.senseKiro();
    this.updateGlow();
    const inyo = this.senses;
    if (!this.isSpawnCleared && inyo.isPresent) this.clearSpawn();
    this.pickPack();
    if (this.onPack) this.brain.syncPack(this.onPack, step);

    const isPlaying = this.isPlaying();
    for (const wolf of this.wolves) {
      const { state } = wolf.clock;
      if (state === WOLF_STATE.gone) {
        this.tickGone(wolf, step);
        continue;
      }
      if (!wolf.isShown) {
        if (state === WOLF_STATE.dead || state === WOLF_STATE.fade)
          this.tickDead(wolf, step);
        else if (
          wolf.isExtra &&
          WolfBrain.isAlive(state) &&
          !this.isExtraOut(wolf)
        ) {
          enterState(wolf.clock, WOLF_STATE.gone);
          wolf.timer = 0;
        }
        continue;
      }
      if (!isPlaying && WolfBrain.isHunting(state)) {
        this.applyTransform(wolf);
        wolf.rig?.update(step);
        continue;
      }
      if (inyo.isDowned) this.brain.breakOff(wolf);
      const distance = Math.hypot(wolf.x - inyo.x, wolf.z - inyo.z);
      if (WolfBrain.isAlive(wolf.clock.state)) {
        if (!this.scared.growl(wolf, step, distance))
          this.brain.think(wolf, step, distance);
        this.scared.watch(wolf, step, distance);
        const kiro = this.companion;
        this.brain.body(wolf, step, kiro?.isOut ? kiro.body : null);
      } else {
        this.tickDead(wolf, step);
      }
      if (!wolf.rig) continue;
      this.applyTransform(wolf);
      wolf.animationTime += step;
      const { animationRadius } = this.config.streaming;
      if (distance < animationRadius || (this.frame + wolf.index) % 2 === 0) {
        wolf.rig.update(wolf.animationTime);
        wolf.animationTime = 0;
      }
    }

    if (isPlaying) this.updateHealthBars(step);
    this.updatePredator();
    this.updateWait(step);
    inyo.shot = false;
    inyo.impact = false;
  }

  public destroy(): void {
    for (const wolf of this.wolves) wolf.rig?.destroy();
    this.healthBars.destroy();
    this.prey.clearPredator();
    this.root.removeFromParent();
    this.events.destroy();
  }

  private static stateName(state: WolfState): string {
    return (
      Object.entries(WOLF_STATE).find(([, value]) => value === state)?.[0] ??
      '?'
    );
  }

  private createBrain(grid: NavGrid, ground: HeightSource): WolfBrain {
    return new WolfBrain(
      ground,
      grid,
      new PathFinder(grid),
      new Steering(grid),
      this.senses,
      this.kiro,
      this.prey,
      this.target,
      this.shield,
    );
  }

  private createPacks(setup: WolvesSetup): void {
    const [packRows, wolfRows] = setup.placement.types;
    const fields = setup.placement.fieldCount;
    if (!packRows || !wolfRows) return;
    const packFields = WildWolves.PACK_FIELDS;
    for (let row = 0; row * fields < packRows.length; row++) {
      const at = row * fields;
      const region = packRows[at + packFields.region] ?? 0;
      const isGuard = (packRows[at + packFields.guard] ?? 0) > 0;
      this.packs.push({
        index: this.packs.length,
        region,
        homeX: packRows[at + packFields.x] ?? 0,
        homeZ: packRows[at + packFields.z] ?? 0,
        isGuard,
        isSentry: isGuard && region === WOLVES.wild.pack.sentryRegion,
        isDen: false,
        members: [],
        isHunting: false,
        startCount: 0,
        attacker: null,
        attackGap: 0,
        isBroken: false,
        kiroAttacker: null,
        leader: null,
        voiceTime: 0,
      });
    }
    for (let row = 0; row * fields < wolfRows.length; row++) {
      if (this.wolves.length >= WildWolves.MAX_WOLVES) break;
      this.createWolf(wolfRows, row * fields);
    }
  }

  private createWolf(rows: Float32Array, at: number): void {
    const fields = WildWolves.WOLF_FIELDS;
    const read = (field: number): number => rows[at + field] ?? 0;
    const pack = this.packs[read(fields.pack)];
    if (!pack) return;
    const homeX = read(fields.homeX);
    const homeZ = read(fields.homeZ);
    const isExtra = read(fields.extra) > 0;
    const coat = read(fields.coat);
    const rig =
      coat < 0
        ? null
        : new WolfRig(
            this.template,
            this.kiroCoat ? this.pickCoat() : coat > 0 ? this.grey : this.brown,
            read(fields.size) || 1,
            this.sound,
          );
    const wolf = this.wolfRecord({
      index: this.wolves.length,
      pack,
      mate: read(fields.mate),
      isExtra,
      region: read(fields.region),
      x: homeX,
      z: homeZ,
      yaw: read(fields.yaw),
      side: read(fields.side),
      bold: read(fields.bold),
      sly: read(fields.sly),
      flank: read(fields.flank),
      circleDirection: read(fields.circleDirection),
      shoreSide: read(fields.shoreSide),
      hunger: read(fields.hunger),
      rig,
    });
    if (rig) {
      rig.pawSink = this.pawSink;
      rig.play('Idle', { fade: 0 });
    }
    pack.members.push(wolf);
    this.wolves.push(wolf);
  }

  private wolfRecord(init: WolfInit): Wolf {
    const { x, z, yaw, isExtra, rig } = init;
    return {
      index: init.index,
      pack: init.pack,
      mate: init.mate,
      isExtra,
      region: init.region,
      clock: createStateClock<WolfState>(
        isExtra ? WOLF_STATE.gone : WOLF_STATE.wander,
      ),
      agent: {
        x,
        z,
        yaw,
        side: init.side,
        lastDirection: 0,
        clear: 1,
        sideCooldown: 0,
      },
      path: PathFinder.createPath(),
      patrol: [],
      bold: init.bold,
      sly: init.sly,
      rig,
      homeX: x,
      homeZ: z,
      isHomeReady: false,
      patrolIndex: 0,
      x,
      y: this.heightField.getHeight(x, z),
      z,
      pitch: 0,
      roll: 0,
      lift: 0,
      speed: 0,
      yawVelocity: 0,
      headingX: Number.NaN,
      headingZ: Number.NaN,
      velocityX: 0,
      velocityZ: 0,
      isWalking: false,
      paceScale: 1,
      timer: isExtra ? 0 : THREE.MathUtils.randFloat(1, 4),
      hp: this.config.hp,
      generation: 0,
      isShown: false,
      animationTime: 0,
      aware: 0,
      angry: 0,
      calm: 0,
      lostTime: 0,
      holdTime: 0,
      flank: init.flank,
      flankAngle: 0,
      circleDirection: init.circleDirection,
      ringRadius: 7,
      ringGoal: 7,
      ringGoalTime: 0,
      beatTime: 1.5,
      flipCooldown: 0,
      isFeint: false,
      hasRetreated: false,
      retreatX: 0,
      retreatZ: 0,
      lungeYaw: 0,
      lungeSpeed: 0,
      dodgeTime: 0,
      dodgeRest: 0,
      dodgeCooldown: 0,
      dodgeYaw: 0,
      aimTime: 0,
      attacks: 0,
      isRunBite: false,
      grazeTime: 0,
      isGrazed: false,
      baitTime: 0,
      sees: true,
      isFake: false,
      isDoubled: false,
      isReRush: false,
      isCountering: false,
      staggers: 0,
      staggerTime: 0,
      lockTime: 0.35,
      shoreHold: 0,
      shoreTime: 0,
      shoreSide: init.shoreSide,
      prey: null,
      hunger: init.hunger,
      desiredSpeed: 0,
      desiredYaw: yaw,
      isFacing: false,
      turnScale: 1,
      isBlocked: false,
      pathTime: 0,
      pathIndex: 0,
      goalX: Number.NaN,
      goalZ: Number.NaN,
      routeOk: true,
      stuckTime: 0,
      hasStuckFlip: false,
      lastX: x,
      lastZ: z,
      noticeTime: 0,
      joinTime: -1,
      fleeTime: 0,
      isLooted: false,
      fadeDuration: this.config.fadeTime,
      lieTime: 0,
      isLying: false,
      isRising: false,
      isSpawnHeld: false,
      pool: null,
      downedAt: Number.NaN,
      isOnKiro: false,
      kiroHits: 0,
      pinTime: 0,
      chips: 0,
      lastBlow: 0,
      shoveX: 0,
      shoveZ: 0,
      air: 0,
      airTime: 0,
      airSpan: 0,
      airRise: 0,
      isTossed: false,
    };
  }

  private ensureRig(wolf: Wolf): WolfRig {
    if (wolf.rig) return wolf.rig;
    const rig = this.buildRig(this.pickCoat(), 1);
    wolf.rig = rig;
    return rig;
  }

  private buildRig(coat: THREE.Texture, size: number): WolfRig {
    const rig = new WolfRig(this.template, coat, size, this.sound);
    rig.pawSink = this.pawSink;
    rig.play('Idle', { fade: 0 });
    this.attachFog(rig.holder);
    return rig;
  }

  private pickCoat(): THREE.Texture {
    if (this.kiroCoat)
      return this.kiroCoat === 'brown' ? this.grey : this.brown;
    return Math.random() < 0.5 ? this.brown : this.grey;
  }

  private isExtraOut(wolf: Wolf): boolean {
    const { region, isGuard, isSentry, isDen } = wolf.pack;
    if (isDen) return true;
    if (isSentry) return this.isSentryOut() || this.isGuarded(region);
    if (this.arePacksOut) return true;
    if (!isGuard) return true;
    const { guardCounts } = WOLVES.wild.pack;
    return wolf.mate < (guardCounts[region] ?? 0) && this.isGuarded(region);
  }

  private createDens(): WolfDens {
    const packs = WolfDens.createPacks(this.packs.length);
    this.packs.push(...packs);
    return new WolfDens(packs);
  }

  private denOf(wolf: Wolf): WolfPack | null {
    const { region, isGuard, isSentry } = wolf.pack;
    if (!isGuard || this.isGuarded(region)) return null;
    return isSentry && this.isSentryOut() ? null : this.dens.packOf(wolf);
  }

  private nearestFoe(
    { x, y, z, heading, last }: FoeLook,
    { within, arc, close, keep, heightGap }: FoeAim,
    except: Wolf | null,
  ): Wolf | null {
    let best: Wolf | null = null;
    let bestDistance = Infinity;
    for (const wolf of this.wolves) {
      if (wolf === except) continue;
      if (!wolf.rig || !wolf.isShown || !WolfBrain.isAlive(wolf.clock.state))
        continue;
      if (Math.abs(wolf.y - y) > heightGap) continue;
      const distance = Math.hypot(wolf.x - x, wolf.z - z);
      if (distance > within) continue;
      const side =
        heading === null
          ? 0
          : shortestAngle(heading, Math.atan2(wolf.x - x, wolf.z - z));
      if (distance > close && Math.abs(side) > arc) continue;
      const rank = distance - (last === wolf ? keep : 0);
      if (rank >= bestDistance) continue;
      bestDistance = rank;
      best = wolf;
    }
    return best;
  }

  private senseKiro(): void {
    const kuma = this.lure?.kuma;
    if (kuma) {
      this.senseKuma(kuma);
      return;
    }
    const kiro = this.kiro;
    const companion = this.companion;
    kiro.isPresent = !!companion?.isOut;
    if (!companion?.isOut) {
      kiro.isReachable = false;
      return;
    }
    const body = companion.body;
    kiro.x = body.x;
    kiro.y = body.y;
    kiro.z = body.z;
    kiro.velocityX = body.velocityX;
    kiro.velocityZ = body.velocityZ;
    kiro.speed = Math.hypot(body.velocityX, body.velocityZ);
    kiro.facing = body.agent.yaw;
    kiro.facingSlow = body.agent.yaw;
    kiro.facingX = Math.sin(body.agent.yaw);
    kiro.facingZ = Math.cos(body.agent.yaw);
    kiro.region = body.region;
    kiro.isReachable = companion.isTargetable;
  }

  private senseKuma(kuma: WolfHolder): void {
    const held = this.wolves.find((wolf) => this.lure?.isPulled(wolf));
    if (!held) return;
    const { kiro } = this;
    const { y, yaw, facingX, facingZ, speed, shield } = kuma;
    const { x, z } = this.brain.coreNear(held.x, held.z, shield, kuma);
    kiro.isPresent = true;
    kiro.isReachable = true;
    kiro.region = held.region;
    kiro.x = x;
    kiro.y = y;
    kiro.z = z;
    kiro.velocityX = facingX * speed;
    kiro.velocityZ = facingZ * speed;
    kiro.speed = speed;
    kiro.facing = yaw;
    kiro.facingSlow = yaw;
    kiro.facingX = facingX;
    kiro.facingZ = facingZ;
  }

  private restoreDowned(saved: WolfDownedSave): void {
    const wolf = this.wolves[saved.index];
    if (!wolf || !Number.isFinite(saved.x) || !Number.isFinite(saved.z)) return;
    const rig = this.restoreSpot(wolf, saved);
    wolf.hp = 0;
    wolf.speed = 0;
    wolf.timer = 0;
    wolf.downedAt = Number.isFinite(saved.at) ? saved.at : this.gameHours();
    enterState(wolf.clock, WOLF_STATE.downed);
    wolf.isLying = true;
    wolf.lieTime = 0;
    rig.play('LieLoop', { fade: 0 });
  }

  private restoreFights(fights: readonly WolfFightSave[]): void {
    for (const saved of fights) {
      const wolf = this.wolves[saved.index];
      if (!wolf || wolf.clock.state === WOLF_STATE.downed) continue;
      this.restoreSpot(wolf, saved);
      wolf.hp = this.config.hp - saved.mountHits;
      wolf.chips = saved.chips;
      wolf.kiroHits = saved.kiroHits;
      wolf.isGrazed = saved.chips > 0;
      wolf.aware = 1;
      this.brain.stalk(wolf);
      wolf.holdTime = this.config.resumeHold;
    }
  }

  private restoreSpot(wolf: Wolf, saved: WolfSpotSave): WolfRig {
    const rig = this.ensureRig(wolf);
    const den = this.denOf(wolf);
    const { homeX, homeZ } = wolf;
    if (
      den &&
      Math.hypot(saved.x - den.homeX, saved.z - den.homeZ) <
        Math.hypot(saved.x - homeX, saved.z - homeZ)
    )
      this.dens.move(wolf, den);
    this.cooldownUntil.delete(wolf.index);
    rig.setCoat(this.coatTexture(saved.coat));
    if (Number.isFinite(saved.size))
      rig.setSize(THREE.MathUtils.clamp(saved.size, 0.8, 1.2));
    wolf.x = saved.x;
    wolf.z = saved.z;
    wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
    wolf.agent.yaw = Number.isFinite(saved.yaw) ? saved.yaw : 0;
    wolf.desiredYaw = wolf.agent.yaw;
    return rig;
  }

  private spotSave(wolf: Wolf, rig: WolfRig): WolfSpotSave {
    return {
      index: wolf.index,
      x: wolf.x,
      z: wolf.z,
      yaw: wolf.agent.yaw,
      coat: this.coatOf(rig.coat),
      size: rig.sizeScale,
    };
  }

  private show(wolf: Wolf, on: boolean): void {
    wolf.isShown = on;
    if (!on) {
      wolf.air = 0;
      wolf.airTime = 0;
      wolf.shoveX = 0;
      wolf.shoveZ = 0;
    }
    const holder = wolf.rig?.holder;
    if (!holder) return;
    if (on && !holder.parent) this.root.add(holder);
    else if (!on && holder.parent) holder.removeFromParent();
  }

  private sense(delta: number): void {
    const inyo = this.senses;
    const target = this.target;
    const { x, y, z } = target.position;
    if (Number.isFinite(inyo.previousX) && delta > 0) {
      const velocityX = (x - inyo.previousX) / delta;
      const velocityZ = (z - inyo.previousZ) / delta;
      if (Math.hypot(velocityX, velocityZ) < WildWolves.SPEED_CAP) {
        inyo.velocityX += (velocityX - inyo.velocityX) * WildWolves.SPEED_EASE;
        inyo.velocityZ += (velocityZ - inyo.velocityZ) * WildWolves.SPEED_EASE;
      }
    }
    inyo.previousX = x;
    inyo.previousZ = z;
    inyo.speed = Math.hypot(inyo.velocityX, inyo.velocityZ);
    inyo.x = x;
    inyo.y = y;
    inyo.z = z;
    inyo.facing =
      inyo.speed > 1
        ? Math.atan2(inyo.velocityX, inyo.velocityZ)
        : target.facing;
    inyo.facingX = Math.sin(inyo.facing);
    inyo.facingZ = Math.cos(inyo.facing);
    if (!Number.isFinite(inyo.facingSlow)) inyo.facingSlow = inyo.facing;
    const turn = WildWolves.FACING_RATE * delta;
    inyo.facingSlow += THREE.MathUtils.clamp(
      shortestAngle(inyo.facingSlow, inyo.facing),
      -turn,
      turn,
    );
    inyo.region = this.grid.regionAt(x, z);
    inyo.isPresent = true;
    inyo.isDowned = target.isDowned;
    const ground = this.heightField.getHeight(x, z);
    inyo.isReachable =
      !inyo.isDowned &&
      !target.isInBoat &&
      !target.isGliding &&
      !target.isSwimming &&
      y - ground < WildWolves.REACH_HEIGHT &&
      ground > this.waterLevel;
    inyo.night = nightShare(this.hour(), this.sunrise, this.sunset);
  }

  private updateGlow(): void {
    const { day, night } = WOLVES.eyeGlow;
    const glow = day + (night - day) * this.senses.night;
    if (Math.abs(glow - this.glow) <= 1e-3) return;
    this.glow = glow;
    for (const wolf of this.wolves)
      if (wolf.rig) wolf.rig.uniforms.uGlow.value = glow;
  }

  private aimedAt(wolf: Wolf): boolean {
    const rig = wolf.rig;
    if (!rig || !this.isAiming()) return false;
    const elements = this.camera.matrixWorld.elements;
    const originX = elements[12];
    const originY = elements[13];
    const originZ = elements[14];
    let directionX = -elements[8];
    let directionY = -elements[9];
    let directionZ = -elements[10];
    const length = Math.hypot(directionX, directionY, directionZ) || 1;
    directionX /= length;
    directionY /= length;
    directionZ /= length;
    const toX = wolf.x - originX;
    const toY = wolf.y + rig.height * 0.55 - originY;
    const toZ = wolf.z - originZ;
    const along = toX * directionX + toY * directionY + toZ * directionZ;
    if (along <= 0) return false;
    const offX = toX - directionX * along;
    const offY = toY - directionY * along;
    const offZ = toZ - directionZ * along;
    const radius = this.config.aimRadius;
    return offX * offX + offY * offY + offZ * offZ < radius * radius;
  }

  private clearSpawn(): void {
    this.isSpawnCleared = true;
    const inyo = this.senses;
    const clear = this.config.streaming.spawnClear;
    for (const wolf of this.wolves) {
      const { state } = wolf.clock;
      if (!WolfBrain.isAlive(state) || WolfBrain.isHunting(state)) continue;
      if (wolf.pack.isSentry) continue;
      if (
        (wolf.homeX - inyo.x) ** 2 + (wolf.homeZ - inyo.z) ** 2 >=
        clear * clear
      )
        continue;
      if (wolf.isShown) this.show(wolf, false);
      if (this.warm === wolf) this.warm = null;
      enterState(wolf.clock, WOLF_STATE.gone);
      wolf.timer = 0;
      wolf.isSpawnHeld = true;
    }
    if (
      this.onPack?.members.every(
        (member) => member.clock.state === WOLF_STATE.gone,
      )
    ) {
      this.onPack = null;
    }
  }

  private packDistance(pack: WolfPack): number {
    const inyo = this.senses;
    let best = Infinity;
    for (const member of pack.members) {
      if (member.clock.state === WOLF_STATE.gone) continue;
      best = Math.min(
        best,
        (member.x - inyo.x) ** 2 + (member.z - inyo.z) ** 2,
      );
    }
    return best;
  }

  private isBusy(pack: WolfPack | null): boolean {
    if (!pack) return false;
    return pack.members.some((member) => {
      const { state } = member.clock;
      return (
        state !== WOLF_STATE.gone &&
        (WolfBrain.isHunting(state) ||
          state === WOLF_STATE.alert ||
          state >= WOLF_STATE.downed)
      );
    });
  }

  private pickPack(): void {
    const { activeRadius, keepMargin, switchMargin } = this.config.streaming;
    let pick = this.onPack;
    const keep = activeRadius + keepMargin;
    if (!(this.isBusy(pick) && pick && this.packDistance(pick) < keep * keep)) {
      let best: WolfPack | null = null;
      let bestDistance = activeRadius * activeRadius;
      for (const pack of this.packs) {
        let distance = this.packDistance(pack);
        if (distance === Infinity) continue;
        if (pack === pick)
          distance = Math.max(0, Math.sqrt(distance) - switchMargin) ** 2;
        if (distance < bestDistance) {
          bestDistance = distance;
          best = pack;
        }
      }
      pick = best;
    }
    if (pick === this.onPack) return;
    if (this.onPack) {
      for (const member of this.onPack.members) {
        if (!member.isShown) continue;
        this.show(member, false);
        const { state } = member.clock;
        if (
          WolfBrain.isHunting(state) ||
          state === WOLF_STATE.alert ||
          state === WOLF_STATE.return ||
          state === WOLF_STATE.prey ||
          state === WOLF_STATE.eat
        ) {
          this.brain.goHome(member, true);
        }
      }
    }
    this.onPack = pick;
    if (!pick) return;
    for (const member of pick.members) {
      if (member.clock.state === WOLF_STATE.gone || !member.rig) continue;
      this.brain.prepareHome(member);
      this.show(member, true);
    }
  }

  private updateHealthBars(delta: number): void {
    const { hp, chips } = this.config;
    const target = this.marked;
    for (const wolf of this.wolves) {
      const head = wolf.rig?.head;
      if (!head || !wolf.isShown) continue;
      const isUp = WolfBrain.isAlive(wolf.clock.state);
      const lost =
        1 - wolf.hp / hp + Math.min(wolf.chips, chips.most) * chips.share;
      const mark =
        wolf === target ? 'locked' : this.isThreat(wolf) ? 'hunting' : 'none';
      if (isUp && mark === 'none' && lost === 0) continue;
      this.healthBars.show(
        wolf.index,
        head,
        isUp ? Math.max(chips.least, 1 - lost) : 0,
        mark,
      );
    }
    this.healthBars.update(delta);
  }

  private sighted(): Wolf | null {
    const { sight, sightPoint } = this;
    if (!sight) return null;
    let best: Wolf | null = null;
    let bestGap = Infinity;
    for (const wolf of this.onScreen) {
      if (!wolf.isShown || !WolfBrain.isAlive(wolf.clock.state)) continue;
      sightPoint.set(wolf.x, wolf.y + WildWolves.SIGHT_HEIGHT, wolf.z);
      const gap = sightGap(sight, sightPoint, WildWolves.SIGHT_RADIUS);
      if (gap >= bestGap) continue;
      bestGap = gap;
      best = wolf;
    }
    return best;
  }

  private updatePredator(): void {
    const chaser = this.onPack?.members.find(
      (member) => member.isShown && member.clock.state === WOLF_STATE.prey,
    );
    if (chaser)
      this.prey.setPredator(chaser.x, chaser.z, this.config.prey.fear);
    else this.prey.clearPredator();
  }

  private updateWait(delta: number): void {
    this.waitCheck -= delta;
    if (this.waitCheck > 0) return;
    this.waitCheck = WildWolves.WAIT_CHECK;
    const now = this.gameHours();
    for (const wolf of this.wolves) {
      if (wolf.clock.state !== WOLF_STATE.downed || wolf.isRising) continue;
      if (wolf.pack.isSentry) continue;
      if (!Number.isFinite(wolf.downedAt)) wolf.downedAt = now;
      if (now - wolf.downedAt >= this.config.waitHours) this.getUp(wolf);
    }
  }

  private slump(wolf: Wolf): void {
    wolf.rig?.play('Death', {
      loop: false,
      fade: WildWolves.SLUMP_FADE,
      from: 1,
      isSilent: true,
    });
    wolf.isLying = false;
    wolf.lieTime = 0;
    this.die(wolf);
  }

  private remove(wolf: Wolf): void {
    const { respawnTime } = this.config;
    wolf.isLying = false;
    enterState(wolf.clock, WOLF_STATE.gone);
    wolf.timer = respawnTime;
    this.setCooldown(wolf, respawnTime);
  }

  private getUp(wolf: Wolf): void {
    if (!wolf.isShown || !wolf.rig) {
      this.respawn(wolf);
      return;
    }
    const speed = this.config.getUpSpeed;
    wolf.isRising = true;
    wolf.lieTime =
      wolf.rig.play('GetUp', { loop: false, fade: 0.25, timeScale: speed }) /
      speed;
  }

  private walkOff(wolf: Wolf): void {
    wolf.isRising = false;
    wolf.isLying = false;
    this.brain.heal(wolf);
    this.brain.goHome(wolf);
  }

  private wound(wolf: Wolf, damage: number): void {
    const { leapBonus, breakFree } = this.config;
    const isCaught =
      wolf.clock.state === WOLF_STATE.lunge && damage >= breakFree.heavyHits;
    wolf.hp -= isCaught ? damage * leapBonus : damage;
  }

  private down(wolf: Wolf, blow: WolfBlow | null = null): void {
    const rig = wolf.rig;
    if (!rig) return;
    wolf.isLying = false;
    wolf.hp = 0;
    wolf.speed = 0;
    wolf.velocityX = 0;
    wolf.velocityZ = 0;
    wolf.holdTime = 0;
    wolf.pinTime = 0;
    wolf.chips = 0;
    wolf.isTossed = false;
    const fallTime = blow?.isToss ? this.brain.toss(wolf, blow) : 0;
    if (wolf.pack.isSentry && this.isSentryOut())
      this.events.emit('sentryBeaten');
    if (!this.isKiroTamed) {
      const isFirst = this.tameable === null;
      enterState(wolf.clock, WOLF_STATE.downed);
      wolf.downedAt = this.gameHours();
      this.lieWounded(wolf, fallTime);
      this.events.emit('downed');
      if (!isFirst) this.brain.packLoss(wolf);
      return;
    }
    if (fallTime <= 0) rig.play('Death', { loop: false, fade: 0.12 });
    this.die(wolf);
    this.brain.packLoss(wolf);
  }

  private die(wolf: Wolf): void {
    const config = this.config;
    enterState(wolf.clock, WOLF_STATE.dead);
    wolf.isLooted = false;
    wolf.timer = config.corpseTime;
    if (wolf.airTime <= 0) this.bleed(wolf);
    this.setCooldown(
      wolf,
      config.corpseTime + config.fadeTime + config.respawnTime,
    );
  }

  private lieWounded(wolf: Wolf, fallTime: number): void {
    const rig = wolf.rig;
    if (!rig) return;
    if (fallTime > 0 || rig.currentName === 'Death') {
      wolf.isLying = true;
      wolf.lieTime = fallTime;
      if (fallTime <= 0) rig.play('LieLoop', { fade: 0.35 });
      return;
    }
    const scale = this.config.lieFastScale;
    wolf.isLying = true;
    wolf.lieTime =
      rig.play('LieDown', { loop: false, fade: 0.25, timeScale: scale }) /
      scale;
    if (wolf.lieTime <= 0) rig.play('LieLoop', { fade: 0.3 });
  }

  private bleed(wolf: Wolf): void {
    const rig = wolf.rig;
    if (!rig) return;
    const { size, growTime } = BLOOD.wolf;
    const generation = wolf.generation;
    const forward = rig.length * this.config.bleedForward;
    const yaw = wolf.agent.yaw;
    wolf.pool = this.bloodPools.spawn({
      x: wolf.x + Math.sin(yaw) * forward,
      z: wolf.z + Math.cos(yaw) * forward,
      size: size * rig.sizeScale,
      growTime,
      holdWhile: () =>
        wolf.generation <= generation + 1 &&
        (wolf.clock.state === WOLF_STATE.downed ||
          wolf.clock.state === WOLF_STATE.dead ||
          wolf.clock.state === WOLF_STATE.fade),
    });
  }

  private tickDead(wolf: Wolf, delta: number): void {
    const config = this.config;
    const rig = wolf.rig;
    if (!rig) return;
    const uniforms = rig.uniforms;
    const { state } = wolf.clock;
    const hasLanded = this.brain.drift(wolf, delta);
    wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
    if (hasLanded && state === WOLF_STATE.dead) this.bleed(wolf);
    if (state === WOLF_STATE.downed) {
      if (wolf.lieTime > 0) {
        wolf.lieTime -= delta;
        if (wolf.lieTime <= 0) {
          if (wolf.isRising) this.walkOff(wolf);
          else rig.play('LieLoop', { fade: 0.35 });
        }
      }
    } else if (state === WOLF_STATE.dead) {
      wolf.timer -= delta;
      if (wolf.timer <= 0) {
        enterState(wolf.clock, WOLF_STATE.fade);
        wolf.fadeDuration = config.fadeTime;
        wolf.timer = config.fadeTime;
        wolf.generation++;
      }
    } else if (state === WOLF_STATE.fade) {
      wolf.timer -= delta;
      const share =
        1 - Math.max(0, wolf.timer) / (wolf.fadeDuration || config.fadeTime);
      uniforms.uCutOn.value = 1;
      uniforms.uCutDirection.value = -1;
      uniforms.uCutY.value = wolf.y - 0.1 + (rig.height * 0.75 + 0.2) * share;
      uniforms.uFlash.value =
        0.35 * Math.sin(Math.PI * Math.min(1, share * 1.3));
      if (wolf.timer <= 0) {
        enterState(wolf.clock, WOLF_STATE.gone);
        wolf.timer = config.respawnTime;
        uniforms.uCutOn.value = 0;
        uniforms.uFlash.value = 0;
        this.show(wolf, false);
      }
    }
  }

  private tickGone(wolf: Wolf, delta: number): void {
    const den = this.denOf(wolf);
    if (den) this.dens.move(wolf, den);
    if (wolf.timer > 0) wolf.timer -= delta;
    if (wolf.timer > 0) return;
    if (wolf.isExtra && !this.isExtraOut(wolf)) return;
    const inyo = this.senses;
    const hold = wolf.isSpawnHeld
      ? this.config.streaming.spawnClear
      : this.config.respawnMinDistance;
    const isNear =
      (wolf.homeX - inyo.x) ** 2 + (wolf.homeZ - inyo.z) ** 2 < hold * hold;
    if (isNear && !(wolf.pack.isSentry && this.isSentryOut())) return;
    wolf.isSpawnHeld = false;
    const pack = wolf.pack;
    if (pack.members.length > 1) {
      for (const member of pack.members) {
        if (member === wolf || WolfBrain.isAlive(member.clock.state)) continue;
        if (member.clock.state !== WOLF_STATE.gone) return;
        if (member.timer > 0 && !(member.isExtra && !this.isExtraOut(member)))
          return;
      }
    }
    this.respawn(wolf);
  }

  private respawn(wolf: Wolf): boolean {
    const isFresh = !wolf.rig;
    const rig = this.ensureRig(wolf);
    this.cooldownUntil.delete(wolf.index);
    wolf.generation++;
    wolf.hp = this.config.hp;
    wolf.chips = 0;
    wolf.shoveX = 0;
    wolf.shoveZ = 0;
    wolf.isTossed = false;
    wolf.x = wolf.homeX;
    wolf.z = wolf.homeZ;
    wolf.y = this.heightField.getHeight(wolf.x, wolf.z);
    wolf.agent.x = wolf.x;
    wolf.agent.z = wolf.z;
    wolf.speed = 0;
    wolf.aware = 0;
    wolf.calm = 0;
    wolf.isGrazed = false;
    wolf.prey = null;
    wolf.fleeTime = 0;
    wolf.joinTime = -1;
    wolf.timer = 0;
    wolf.isLooted = false;
    wolf.isLying = false;
    wolf.isRising = false;
    wolf.lift = 0;
    wolf.pitch = 0;
    wolf.roll = 0;
    if (!isFresh) {
      rig.setCoat(this.pickCoat());
      rig.setSize(
        1 + THREE.MathUtils.randFloatSpread(2) * this.config.sizeJitter,
      );
    }
    rig.uniforms.uGlow.value = this.glow < 0 ? WOLVES.eyeGlow.day : this.glow;
    rig.resetBend();
    this.brain.rest(wolf);
    if (wolf.pack === this.onPack) {
      this.brain.prepareHome(wolf);
      this.show(wolf, true);
    }
    return true;
  }

  private applyTransform(wolf: Wolf): void {
    const rig = wolf.rig;
    if (!rig) return;
    const yaw = wolf.agent.yaw;
    if (WolfBrain.isAlive(wolf.clock.state)) {
      const half = rig.length * 0.3;
      const aheadX = Math.sin(yaw) * half;
      const aheadZ = Math.cos(yaw) * half;
      const rise =
        this.heightField.getHeight(wolf.x + aheadX, wolf.z + aheadZ) -
        this.heightField.getHeight(wolf.x - aheadX, wolf.z - aheadZ);
      const limit = WildWolves.SLOPE_PITCH;
      const pitch = THREE.MathUtils.clamp(
        -Math.atan2(rise, half * 2),
        -limit,
        limit,
      );
      wolf.pitch += (pitch - wolf.pitch) * WildWolves.EASE;
      wolf.roll *= 1 - WildWolves.EASE;
      wolf.lift *= 1 - WildWolves.EASE;
    } else if (wolf.airTime <= 0) {
      this.restFit(wolf);
    }
    rig.holder.position.set(wolf.x, wolf.y + wolf.lift + wolf.air, wolf.z);
    rig.holder.rotation.set(wolf.pitch, yaw, wolf.roll);
  }

  private restFit(wolf: Wolf): void {
    const rig = wolf.rig;
    if (!rig) return;
    const field = this.heightField;
    const half = rig.length * 0.35;
    const side = rig.length * 0.15;
    const forwardX = Math.sin(wolf.agent.yaw);
    const forwardZ = Math.cos(wolf.agent.yaw);
    const front = field.getHeight(
      wolf.x + forwardX * half,
      wolf.z + forwardZ * half,
    );
    const back = field.getHeight(
      wolf.x - forwardX * half,
      wolf.z - forwardZ * half,
    );
    const right = field.getHeight(
      wolf.x + forwardZ * side,
      wolf.z - forwardX * side,
    );
    const left = field.getHeight(
      wolf.x - forwardZ * side,
      wolf.z + forwardX * side,
    );
    const pitchLimit = WildWolves.SLOPE_PITCH;
    const rollLimit = WildWolves.REST_ROLL;
    const pitch = THREE.MathUtils.clamp(
      -Math.atan2(front - back, half * 2),
      -pitchLimit,
      pitchLimit,
    );
    const roll = THREE.MathUtils.clamp(
      Math.atan2(right - left, side * 2),
      -rollLimit,
      rollLimit,
    );
    wolf.pitch += (pitch - wolf.pitch) * WildWolves.EASE;
    wolf.roll += (roll - wolf.roll) * WildWolves.EASE;
    if (wolf.isLying) {
      const snow = this.snowLift(wolf.x, wolf.z);
      wolf.lift += (snow - wolf.lift) * WildWolves.EASE;
      return;
    }
    const torso = this.restNeed(rig, rig.restTorso);
    const limbs = this.restNeed(rig, rig.restLimbs);
    const need = Math.max(torso, Math.min(limbs, torso + this.config.limbLift));
    const { min, max } = WildWolves.LIFT_RANGE;
    const goal = THREE.MathUtils.clamp(wolf.lift + need, min, max);
    wolf.lift += (goal - wolf.lift) * WildWolves.LIFT_EASE;
  }

  private restNeed(rig: WolfRig, contacts: readonly WolfContact[]): number {
    let need = -Infinity;
    for (const { bone, depth } of contacts) {
      const elements = bone.matrixWorld.elements;
      const x = elements[12];
      const y = elements[13];
      const z = elements[14];
      need = Math.max(
        need,
        this.heightField.getHeight(x, z) +
          this.snowLift(x, z) +
          depth * rig.sizeScale -
          y,
      );
    }
    return need > -Infinity ? need : 0;
  }

  private encode(wolf: Wolf, bone: number): number {
    return (
      (wolf.generation * WildWolves.MAX_WOLVES + wolf.index) *
        WildWolves.BONE_SLOTS +
      bone
    );
  }

  private decode(code: number): Wolf | null {
    const bone = code % WildWolves.BONE_SLOTS;
    const rest = (code - bone) / WildWolves.BONE_SLOTS;
    const index = rest % WildWolves.MAX_WOLVES;
    const generation = (rest - index) / WildWolves.MAX_WOLVES;
    const wolf = this.wolves[index];
    return wolf?.generation === generation ? wolf : null;
  }

  private setCooldown(wolf: Wolf, time: number): void {
    this.cooldownUntil.set(wolf.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(WildWolves.SAVE_PREFIX) || until <= now) continue;
      const wolf =
        this.wolves[Number(key.slice(WildWolves.SAVE_PREFIX.length))];
      if (!wolf) continue;
      this.cooldownUntil.set(wolf.index, until);
      enterState(wolf.clock, WOLF_STATE.gone);
      wolf.timer = (until - now) / 1000;
    }
  }

  private findCollectable(feet: THREE.Vector3): Wolf | null {
    let nearest: Wolf | null = null;
    let nearestDistance = this.config.collectRadius ** 2;
    for (const wolf of this.wolves) {
      if (
        !wolf.isShown ||
        wolf.clock.state !== WOLF_STATE.dead ||
        wolf.isLooted
      )
        continue;
      const distance = (wolf.x - feet.x) ** 2 + (wolf.z - feet.z) ** 2;
      if (distance >= nearestDistance) continue;
      nearest = wolf;
      nearestDistance = distance;
    }
    return nearest;
  }
}
