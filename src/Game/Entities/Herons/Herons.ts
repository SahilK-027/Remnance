import * as THREE from 'three';
import { BLOOD } from '../../../Config/blood';
import { FIRE } from '../../../Config/fire';
import { HERON_STATE, HERONS } from '../../../Config/herons';
import { SCARE } from '../../../Config/scare';
import { WATER } from '../../../Config/water';
import fragmentPars from '../../../Shaders/Patches/HeronTint/fragmentPars.glsl';
import map from '../../../Shaders/Patches/HeronTint/map.glsl';
import type { ArrowKind, HuntHit } from '../../../Types/archery';
import type { BloodPoolSpawner } from '../../../Types/blood';
import type { Burnable, BurnSpot } from '../../../Types/fire';
import type {
  Heron,
  HeronClipName,
  HeronEvents,
  HeronFlock,
  HeronMorph,
  HeronSite,
  HeronState,
  HeronsSetup,
} from '../../../Types/herons';
import type { GlintSource } from '../../../Types/pickups';
import type { SwordBlow } from '../../../Types/sword';
import type { SnowLift } from '../../../Types/trails';
import type { WarmUpStage, WarmUpTarget } from '../../../Types/warmUp';
import EventEmitter from '../../Core/EventEmitter';
import {
  createStateClock,
  enterState,
  tickState,
} from '../../Sim/Behaviour/stateMachine';
import type Regions from '../../Sim/Regions/Regions';
import { raySphere } from '../../Systems/Archery/raySphere';
import { bladeTouches } from '../../Systems/Sword/bladeTouches';
import { pickWeighted, rollRange, seededRandom } from '../../Utils/random';
import type HeightField from '../../World/Terrain/HeightField';
import type WaterFoam from '../../World/Water/WaterFoam';
import AnimalRig from '../Animals/AnimalRig';
import { showBody, tickMixer, wantsActive } from '../Animals/animalStreaming';
import CorpseDissolve from '../Animals/CorpseDissolve';
import PlayerFear from '../Animals/PlayerFear';
import { findHeronSites } from './heronSites';

const CLIPS: Record<HeronClipName, RegExp> = {
  idle: /^Idle_2$/,
  alert: /^Idle_1$/,
  walk: /^Walk$/,
  drink: /^Drink$/,
  takeoff: /^land_to_fly$/,
  fly: /^Fly$/,
  land: /^fly_to_land$/,
  death: /^Death$/,
};
const ONCE: readonly HeronClipName[] = ['drink', 'takeoff', 'land', 'death'];

export default class Herons implements Burnable, GlintSource, WarmUpTarget {
  private static readonly SAVE_PREFIX = 'heron:';
  private static readonly MAX_DELTA = 0.1;
  private static readonly SPOT_TRIES = 10;
  private static readonly ARRIVE = 0.15;
  private static readonly FACE = 0.5;
  private static readonly TAKEOFF_TURN = 4;
  private static readonly ALERT_TURN = 2.4;
  private static readonly CLIMB_RATE = 3;
  private static readonly ACCELERATION = 2;
  private static readonly GROUND_CLEARANCE = 1.5;
  private static readonly SHORT_FADE = 0.15;
  private static readonly NECK_BONES = /^(neck\d|head)$/;

  private readonly heightField: HeightField;
  private readonly regions: Regions;
  private readonly rig: AnimalRig;
  private readonly clips: Record<HeronClipName, THREE.AnimationClip>;
  private readonly sites: HeronSite[];
  private readonly flocks: HeronFlock[];
  private readonly herons: Heron[];
  private readonly fear: PlayerFear;
  private readonly random: () => number;
  private readonly bodyCentre: THREE.Vector3;
  private readonly rayCentre: THREE.Vector3;
  private readonly boneScale: THREE.Vector3;
  private readonly threat: THREE.Vector3;
  private readonly dead: Set<Heron>; // dying, dead or gone, ticked while hidden too
  private readonly cooldownUntil: Map<number, number>; // heron → epoch ms it respawns
  private readonly dissolve: CorpseDissolve<Heron>;
  private readonly bloodPools: BloodPoolSpawner;
  private readonly snowLift: SnowLift;
  private readonly foam: WaterFoam | null;
  private readonly splashPoint: THREE.Vector3;
  private frame: number;

  public readonly burnLook = FIRE.animals.looks.heron;
  public readonly hitEffect = 'bloodSparkle';
  public readonly seatAtHitPoint = false;
  public readonly arrowSeatDepth = HERONS.arrowSeatDepth;
  public readonly root: THREE.Group;
  public readonly events: EventEmitter<HeronEvents>;

  public constructor(setup: HeronsSetup) {
    this.heightField = setup.heightField;
    this.clips = Herons.findClips(setup.model.animations);
    this.rig = new AnimalRig({
      scene: setup.model.scene,
      clip: this.clips.idle,
      headBones: /^head$/,
      length: HERONS.length,
    });
    this.bodyCentre =
      this.rig.bodyPoint([/^body$/]) ??
      new THREE.Vector3(0, this.rig.height * 0.45, 0);
    this.rayCentre = new THREE.Vector3();
    this.boneScale = new THREE.Vector3();
    this.threat = new THREE.Vector3();
    this.dead = new Set();
    this.cooldownUntil = new Map();
    this.dissolve = new CorpseDissolve();
    this.bloodPools = setup.bloodPools;
    this.snowLift = setup.snowLift;
    this.foam = setup.foam;
    this.splashPoint = new THREE.Vector3();
    this.events = new EventEmitter();
    this.regions = setup.regions;
    this.sites = findHeronSites(
      setup.heightField,
      setup.regions,
      setup.koiPlacement,
    );
    this.random = seededRandom(HERONS.seed + 1);
    this.fear = new PlayerFear();
    this.root = new THREE.Group();
    this.root.name = 'Herons';
    this.flocks = [];
    this.herons = [];
    this.frame = 0;
    this.createFlocks(setup.model.scene);
    this.restoreCooldowns(setup.cooldowns);
    setup.scene.add(this.root);
  }

  public get siteCount(): number {
    return this.sites.length;
  }

  public get flockCount(): number {
    return this.flocks.length;
  }

  public get heronCount(): number {
    return this.herons.length;
  }

  public get shownHerons(): number {
    return this.root.children.length;
  }

  public get cooldowns(): Record<string, number> {
    const saved: Record<string, number> = {};
    for (const [index, until] of this.cooldownUntil) {
      saved[`${Herons.SAVE_PREFIX}${String(index)}`] = until;
    }
    return saved;
  }

  public get bodies(): readonly THREE.Object3D[] {
    return this.herons.map((heron) => heron.holder);
  }

  public get fearRadius(): number {
    return this.fear.radius(HERONS.alertRadius);
  }

  public standOffNearest(
    from: THREE.Vector3,
    distance: number,
    out: THREE.Vector3,
  ): boolean {
    let best: Heron | null = null;
    let bestDistance = Infinity;
    for (const flock of this.flocks) {
      const [lead] = flock.members;
      if (!lead) continue;
      const squared = (lead.x - from.x) ** 2 + (lead.z - from.z) ** 2;
      if (squared >= bestDistance) continue;
      best = lead;
      bestDistance = squared;
    }
    if (!best) return false;
    const toward = Math.atan2(from.x - best.x, from.z - best.z);
    const tries = 16;
    for (let i = 0; i < tries; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const angle = toward + side * Math.ceil(i / 2) * ((Math.PI * 2) / tries);
      const x = best.x + Math.sin(angle) * distance;
      const z = best.z + Math.cos(angle) * distance;
      const y = this.heightField.getHeight(x, z);
      if (y < WATER.level + HERONS.sites.shoreMin) continue;
      out.set(x, y, z);
      return true;
    }
    out.set(best.x, this.heightField.getHeight(best.x, best.z), best.z);
    return true;
  }

  public forEachGlint(visit: (x: number, y: number, z: number) => void): void {
    for (const heron of this.dead) {
      if (
        heron.clock.state !== HERON_STATE.dead ||
        heron === this.dissolve.body
      )
        continue;
      visit(heron.x, heron.y, heron.z);
    }
  }

  public canCollect(feet: THREE.Vector3): boolean {
    return this.findCollectable(feet) !== null;
  }

  public tryCollect(feet: THREE.Vector3): boolean {
    const nearest = this.findCollectable(feet);
    if (!nearest) return false;
    this.finishCollect();
    this.setCooldown(nearest, HERONS.respawnTime);
    this.dissolve.startOn(nearest, nearest.holder, Herons.meshesOf(nearest));
    this.events.emit('caught', nearest.index);
    return true;
  }

  public raycast(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
    hit: HuntHit,
  ): boolean {
    let found = false;
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const heron of flock.members) {
        if (!Herons.isAlive(heron)) continue;
        const distance = this.hitDistance(heron, origin, direction, length);
        if (distance < 0 || (found && distance >= hit.distance)) continue;
        found = true;
        hit.index = heron.index;
        hit.distance = distance;
      }
    }
    if (found) hit.point.copy(origin).addScaledVector(direction, hit.distance);
    return found;
  }

  public kill(index: number, kind: ArrowKind): void {
    const heron = this.herons[index];
    if (!heron || !Herons.isAlive(heron)) return;
    heron.hits += kind === 'basic' ? 1 : HERONS.hitsToKill;
    if (heron.hits >= HERONS.hitsToKill) {
      this.die(heron);
      return;
    }
    this.sound(heron, 'shot');
    this.leave(heron.flock, this.threat.set(heron.x, heron.y, heron.z));
  }

  public scare(point: THREE.Vector3, radius: number): void {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      const isNear = flock.members.some(
        (heron) =>
          Herons.isAlive(heron) &&
          heron.clock.state < HERON_STATE.takeoff &&
          Math.hypot(heron.x - point.x, heron.z - point.z) < radius,
      );
      if (isNear) this.leave(flock, point);
    }
  }

  public forEachLive(
    visit: (index: number, feet: THREE.Vector3Like) => void,
  ): void {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const heron of flock.members)
        if (Herons.isAlive(heron)) visit(heron.index, heron);
    }
  }

  public burnSpot(index: number, out: BurnSpot): boolean {
    const heron = this.herons[index];
    if (
      !heron ||
      heron.clock.state === HERON_STATE.gone ||
      !heron.flock.isActive ||
      (heron.floatTime >= 0 && this.isOverDeep(heron))
    )
      return false;
    this.centreOf(heron, out.centre);
    out.yaw = heron.yaw;
    out.scale = 1;
    out.isAlive = Herons.isAlive(heron);
    return true;
  }

  public panic(index: number): void {
    const heron = this.herons[index];
    if (heron)
      this.scare(this.threat.set(heron.x, heron.y, heron.z), SCARE.fire);
  }

  public scorch(index: number): void {
    const heron = this.herons[index];
    if (heron && Herons.isAlive(heron)) this.die(heron);
  }

  public slash(blow: SwordBlow, out: THREE.Vector3): boolean {
    for (const flock of this.flocks) {
      if (!flock.isActive) continue;
      for (const heron of flock.members) {
        if (!Herons.isAlive(heron)) continue;
        this.centreOf(heron, out);
        if (!bladeTouches(blow, out, HERONS.bladeRadius)) continue;
        this.die(heron);
        return true;
      }
    }
    return false;
  }

  public getPose(
    index: number,
    position: THREE.Vector3,
    quaternion: THREE.Quaternion,
  ): number {
    const heron = this.herons[index];
    if (!heron?.flock.isActive || heron.clock.state === HERON_STATE.gone)
      return -1;
    const bone = heron.bodyBone;
    if (bone) {
      bone.updateWorldMatrix(true, false);
      bone.matrixWorld.decompose(position, quaternion, this.boneScale);
      return 1;
    }
    quaternion.copy(heron.holder.quaternion);
    position
      .copy(this.bodyCentre)
      .applyQuaternion(quaternion)
      .add(heron.holder.position);
    return 1;
  }

  public setWarmUp(stage: WarmUpStage): void {
    const [heron] = this.herons;
    if (heron) {
      showBody(
        this.root,
        heron.holder,
        stage !== 'off' ||
          (heron.flock.isActive && heron.clock.state !== HERON_STATE.gone),
      );
      if (stage === 'dissolve') this.dissolve.prime(Herons.meshesOf(heron));
      else this.dissolve.stop();
    }
  }

  public update(delta: number, feet: THREE.Vector3): void {
    const step = Math.min(delta, Herons.MAX_DELTA);
    this.frame++;
    if (this.dissolve.update(step)) this.finishCollect();
    this.fear.update(step, feet);
    const alertRadius = this.fear.radius(HERONS.alertRadius);
    const fleeRadius = this.fear.radius(HERONS.fleeRadius);

    for (const flock of this.flocks) {
      const distance = this.flockDistance(flock, feet);
      const active = wantsActive(flock.isActive, distance, HERONS.streaming);
      if (active !== flock.isActive) this.setFlockActive(flock, active);
      if (!active) continue;

      flock.quiet -= step;
      this.updateThreat(flock, step, feet, alertRadius, fleeRadius);
      for (const heron of flock.members) {
        if (!Herons.isAlive(heron)) continue;
        tickState(heron.clock, step);
        this.updateHeron(heron, step, feet);
        this.place(heron);
        const near = (heron.x - feet.x) ** 2 + (heron.z - feet.z) ** 2;
        heron.animationTime = tickMixer(
          heron.mixer,
          heron.animationTime + step,
          near,
          this.frame + heron.index,
          HERONS.streaming,
        );
      }
    }

    if (this.dead.size > 0) this.updateDead(step, feet);
  }

  public destroy(): void {
    this.dissolve.destroy();
    this.events.destroy();
    for (const heron of this.herons) {
      heron.mixer.stopAllAction();
      heron.mixer.uncacheRoot(heron.model);
      heron.material.dispose();
    }
    this.root.removeFromParent();
  }

  private die(heron: Heron): void {
    enterState(heron.clock, HERON_STATE.dying);
    heron.fall = 0;
    heron.bled = false;
    heron.floatTime = -1;
    heron.solo = false;
    heron.react = -1;
    heron.wantsDrink = false;
    this.play(heron, 'death', Herons.SHORT_FADE);
    this.sound(heron, 'shot');
    this.dead.add(heron);
    this.setCooldown(
      heron,
      this.clips.death.duration + HERONS.corpseTime + HERONS.respawnTime,
    );
    this.leave(heron.flock, this.threat.set(heron.x, heron.y, heron.z));
  }

  private createFlocks(source: THREE.Object3D): void {
    const sourceMaterial = Herons.findMaterial(source);
    const koiSites = this.sites.flatMap((site, i) => (site.nearKoi ? [i] : []));
    const otherSites = this.sites
      .flatMap((site, i) => (site.nearKoi ? [] : [i]))
      .slice(0, HERONS.flocks.other);
    for (const site of [...koiSites, ...otherSites]) {
      const flock: HeronFlock = {
        index: this.flocks.length,
        members: [],
        site,
        isActive: false,
        alert: 0,
        quiet: 0,
        stay: rollRange(HERONS.stay, this.random),
      };
      const size = Math.floor(rollRange(HERONS.flockSize, this.random));
      for (let i = 0; i < size; i++) {
        const heron = this.createHeron(flock, sourceMaterial);
        flock.members.push(heron);
        this.herons.push(heron);
      }
      this.flocks.push(flock);
    }
  }

  private createHeron(
    flock: HeronFlock,
    source: THREE.MeshStandardMaterial,
  ): Heron {
    const material = this.tintedMaterial(source);
    const body = this.rig.createBody(() => material);
    const actions = {} as Record<HeronClipName, THREE.AnimationAction>;
    for (const name of Object.keys(CLIPS) as HeronClipName[]) {
      const action = body.mixer.clipAction(this.clips[name]);
      if (ONCE.includes(name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      actions[name] = action;
    }
    for (const name of ['idle', 'alert', 'walk', 'drink'] as const) {
      actions[name].timeScale = 1 + (this.random() * 2 - 1) * HERONS.rateSpread;
    }
    actions.fly.timeScale = 0.92 + this.random() * 0.16;
    const neckBones: THREE.Object3D[] = [];
    body.model.traverse((child) => {
      if (Herons.NECK_BONES.test(child.name)) neckBones.push(child);
    });
    const site = this.siteOf(flock);
    const heron: Heron = {
      index: this.herons.length,
      flock,
      holder: body.holder,
      model: body.model,
      mixer: body.mixer,
      actions,
      material,
      bodyBone: body.model.getObjectByName('body') ?? null,
      neckBones,
      clock: createStateClock<HeronState>(HERON_STATE.idle),
      current: 'idle',
      x: site.x,
      y: 0,
      z: site.z,
      yaw: this.random() * Math.PI * 2,
      bank: 0,
      pitch: 0,
      speed: 0,
      targetX: site.x,
      targetZ: site.z,
      timer: rollRange(HERONS.idleTime, this.random),
      delay: 0,
      offsetX: 0,
      offsetZ: 0,
      startX: 0,
      startY: 0,
      startZ: 0,
      animationTime: 0,
      wantsDrink: false,
      fall: 0,
      bled: false,
      floatTime: -1,
      impact: 0,
      hits: 0,
      react: -1,
      wariness: rollRange(HERONS.wariness, this.random),
      solo: false,
      haste: 1,
      veer: 0,
      cruiseHeight: HERONS.flight.height,
      cruiseSpeed: HERONS.flight.speed,
      glide: HERONS.flight.glideDistance,
    };
    this.pickOffset(heron);
    heron.x = site.x + heron.offsetX;
    heron.z = site.z + heron.offsetZ;
    heron.y = this.groundAt(heron.x, heron.z);
    actions.idle.play();
    actions.idle.time = this.random() * this.clips.idle.duration;
    return heron;
  }

  private flockDistance(flock: HeronFlock, feet: THREE.Vector3): number {
    let nearest = Infinity;
    for (const heron of flock.members) {
      if (heron.clock.state === HERON_STATE.gone) continue;
      nearest = Math.min(
        nearest,
        (heron.x - feet.x) ** 2 + (heron.z - feet.z) ** 2,
      );
    }
    if (nearest < Infinity) return nearest;
    const site = this.siteOf(flock);
    return (site.x - feet.x) ** 2 + (site.z - feet.z) ** 2;
  }

  private setFlockActive(flock: HeronFlock, active: boolean): void {
    flock.isActive = active;
    for (const heron of flock.members) {
      if (
        !active &&
        Herons.isAlive(heron) &&
        heron.clock.state >= HERON_STATE.takeoff
      ) {
        const site = this.siteOf(flock);
        heron.x = site.x + heron.offsetX;
        heron.z = site.z + heron.offsetZ;
        heron.y = this.groundAt(heron.x, heron.z);
        heron.bank = 0;
        heron.pitch = 0;
        heron.speed = 0;
        this.toIdle(heron);
      }
      if (active) this.place(heron);
      showBody(
        this.root,
        heron.holder,
        active && heron.clock.state !== HERON_STATE.gone,
      );
    }
  }

  private updateThreat(
    flock: HeronFlock,
    delta: number,
    feet: THREE.Vector3,
    alertRadius: number,
    fleeRadius: number,
  ): void {
    let nearest = Infinity;
    for (const heron of flock.members) {
      if (!Herons.isAlive(heron)) continue;
      if (heron.clock.state >= HERON_STATE.takeoff) {
        if (heron.clock.state === HERON_STATE.takeoff && !heron.solo) return;
        continue;
      }
      nearest = Math.min(
        nearest,
        Math.hypot(heron.x - feet.x, heron.z - feet.z),
      );
    }

    if (nearest === Infinity) return;
    if (nearest < fleeRadius) {
      this.leave(flock, feet);
      return;
    }
    if (nearest < alertRadius) {
      flock.alert = HERONS.calmTime;
      for (const heron of flock.members) {
        const { state } = heron.clock;
        if (state === HERON_STATE.alert || state >= HERON_STATE.takeoff)
          continue;
        const distance = Math.hypot(heron.x - feet.x, heron.z - feet.z);
        if (distance > alertRadius * heron.wariness) continue;
        if (heron.react < 0)
          heron.react = rollRange(HERONS.reaction, this.random);
        heron.react -= delta;
        if (heron.react > 0) continue;
        heron.react = -1;
        enterState(heron.clock, HERON_STATE.alert);
        heron.speed = 0;
        this.play(heron, 'alert');
        this.call(heron);
      }
      return;
    }
    for (const heron of flock.members) heron.react = -1;
    if (flock.alert > 0) {
      flock.alert -= delta;
      return;
    }
    let anyAlert = false;
    for (const heron of flock.members) {
      if (heron.clock.state !== HERON_STATE.alert) continue;
      if (this.random() < HERONS.calmRate * delta) this.toIdle(heron);
      else anyAlert = true;
    }
    if (anyAlert) return;
    flock.stay -= delta;
    if (flock.stay <= 0) this.leave(flock, null);
  }

  private leave(flock: HeronFlock, threat: THREE.Vector3 | null): void {
    const from = this.siteOf(flock);
    const { min, max } = HERONS.hopRange;
    let best = -1;
    let bestScore = -Infinity;
    for (let i = 0; i < this.sites.length; i++) {
      const site = this.sites[i];
      if (!site || i === flock.site || this.isTaken(i, flock)) continue;
      const distance = Math.hypot(site.x - from.x, site.z - from.z);
      if (distance < min || distance > max) continue;
      const score = threat
        ? Math.hypot(site.x - threat.x, site.z - threat.z) - distance * 0.3
        : this.random();
      if (score <= bestScore) continue;
      best = i;
      bestScore = score;
    }
    if (best < 0) {
      flock.stay = rollRange(HERONS.stay, this.random);
      if (!threat) return;
      best = flock.site;
    }
    const sameSite = best === flock.site;
    flock.site = best;
    flock.stay = rollRange(HERONS.stay, this.random);
    flock.alert = 0;
    const order = [...flock.members].sort((a, b) =>
      threat
        ? (a.x - threat.x) ** 2 +
          (a.z - threat.z) ** 2 -
          ((b.x - threat.x) ** 2 + (b.z - threat.z) ** 2)
        : 0,
    );
    let delay = 0;
    for (const heron of order) {
      if (!Herons.isAlive(heron)) continue;
      heron.react = -1;
      heron.haste = threat ? this.hasteFrom(heron, threat) : 1;
      this.pickOffset(heron);
      const site = this.siteOf(flock);
      let x = site.x + heron.offsetX;
      let z = site.z + heron.offsetZ;
      if (sameSite && threat) {
        x = from.x + (from.x - threat.x) * 2;
        z = from.z + (from.z - threat.z) * 2;
      }
      const { state } = heron.clock;
      if (state === HERON_STATE.land) {
        continue;
      }
      if (state === HERON_STATE.fly || state === HERON_STATE.takeoff) {
        this.setFlight(heron, x, z, false);
        continue;
      }
      this.startFlight(heron, x, z, false, delay);
      delay += rollRange(HERONS.takeoffDelay, this.random) / heron.haste;
    }
  }

  private hasteFrom(heron: Heron, threat: THREE.Vector3): number {
    const distance = Math.hypot(heron.x - threat.x, heron.z - threat.z);
    const closeness = Math.max(0, 1 - distance / HERONS.fleeRadius.walk);
    return HERONS.haste.min + HERONS.haste.range * closeness;
  }

  private sound(
    heron: Heron,
    event: 'called' | 'tookOff' | 'landed' | 'shot' | 'fellIn',
  ): void {
    if (heron.flock.isActive) this.events.emit(event, heron);
  }

  private call(heron: Heron): void {
    if (heron.flock.quiet > 0) return;
    heron.flock.quiet = rollRange(HERONS.callGap, this.random);
    this.sound(heron, 'called');
  }

  private spread(amount: number): number {
    return (this.random() * 2 - 1) * amount;
  }

  private startFlight(
    heron: Heron,
    x: number,
    z: number,
    solo: boolean,
    delay: number,
  ): void {
    this.setFlight(heron, x, z, solo);
    heron.delay = delay;
    heron.startY = heron.y;
    heron.speed = 0;
    heron.wantsDrink = false;
    heron.veer = this.spread(HERONS.flight.veer);
    if (delay > 0 && heron.current === 'walk') this.play(heron, 'idle');
    enterState(heron.clock, HERON_STATE.takeoff);
  }

  private setFlight(heron: Heron, x: number, z: number, solo: boolean): void {
    const { flight } = HERONS;
    const distance = Math.hypot(x - heron.x, z - heron.z);
    heron.targetX = x;
    heron.targetZ = z;
    heron.solo = solo;
    if (solo) heron.haste = 1;
    heron.cruiseHeight = solo
      ? HERONS.solo.height
      : flight.height + this.spread(flight.heightSpread);
    heron.cruiseSpeed = solo
      ? HERONS.solo.speed
      : flight.speed * Math.sqrt(heron.haste) + this.spread(flight.speedSpread);
    heron.glide = Math.max(4, Math.min(flight.glideDistance, distance * 0.5));
  }

  private updateHeron(heron: Heron, delta: number, feet: THREE.Vector3): void {
    switch (heron.clock.state) {
      case HERON_STATE.idle:
        heron.timer -= delta;
        if (heron.timer <= 0) this.chooseActivity(heron);
        break;
      case HERON_STATE.walk:
        this.updateWalk(heron, delta);
        break;
      case HERON_STATE.drink:
        this.turnToward(
          heron,
          heron.targetX,
          heron.targetZ,
          HERONS.turnRate * delta,
        );
        heron.timer -= delta;
        if (heron.timer <= 0) this.toIdle(heron);
        break;
      case HERON_STATE.alert:
        this.turnToward(heron, feet.x, feet.z, Herons.ALERT_TURN * delta);
        break;
      case HERON_STATE.takeoff:
        this.updateTakeoff(heron, delta);
        break;
      case HERON_STATE.fly:
        this.updateFly(heron, delta);
        break;
      case HERON_STATE.land:
        this.updateLand(heron);
        break;
      case HERON_STATE.dying:
      case HERON_STATE.dead:
      case HERON_STATE.gone:
        break;
    }
  }

  private chooseActivity(heron: Heron): void {
    if (this.random() < HERONS.callChance) this.call(heron);
    const roll = this.random();
    if (roll < HERONS.drinkChance) {
      const here = this.heightField.getHeight(heron.x, heron.z) - WATER.level;
      if (here < HERONS.ground.drinkHeight) {
        this.startDrink(heron);
        return;
      }
      if (this.pickSpot(heron, true)) {
        heron.wantsDrink = true;
        enterState(heron.clock, HERON_STATE.walk);
        this.play(heron, 'walk');
        return;
      }
    } else if (roll < HERONS.drinkChance + HERONS.soloChance) {
      if (this.pickHop(heron)) return;
    } else if (
      roll <
      HERONS.drinkChance + HERONS.soloChance + HERONS.walkChance
    ) {
      if (this.pickSpot(heron, false)) {
        heron.wantsDrink = false;
        enterState(heron.clock, HERON_STATE.walk);
        this.play(heron, 'walk');
        return;
      }
    }
    heron.timer = rollRange(HERONS.idleTime, this.random);
  }

  private updateWalk(heron: Heron, delta: number): void {
    const dx = heron.targetX - heron.x;
    const dz = heron.targetZ - heron.z;
    const distance = Math.hypot(dx, dz);
    if (distance < Herons.ARRIVE) {
      if (heron.wantsDrink) this.startDrink(heron);
      else this.toIdle(heron);
      return;
    }
    const off = this.turnToward(
      heron,
      heron.targetX,
      heron.targetZ,
      HERONS.turnRate * delta,
    );
    if (off > Herons.FACE) return;
    const move = Math.min(distance, HERONS.walkSpeed * delta);
    heron.x += Math.sin(heron.yaw) * move;
    heron.z += Math.cos(heron.yaw) * move;
    heron.y = this.groundAt(heron.x, heron.z);
  }

  private startDrink(heron: Heron): void {
    const gradient = { x: 0, z: 0 };
    this.heightField.getGradient(heron.x, heron.z, 1, gradient);
    const length = Math.hypot(gradient.x, gradient.z) || 1;
    heron.targetX = heron.x - (gradient.x / length) * 2;
    heron.targetZ = heron.z - (gradient.z / length) * 2;
    heron.timer = this.clips.drink.duration;
    heron.wantsDrink = false;
    enterState(heron.clock, HERON_STATE.drink);
    this.play(heron, 'drink');
  }

  private updateTakeoff(heron: Heron, delta: number): void {
    if (heron.delay > 0) {
      heron.delay -= delta;
      heron.clock.elapsed = 0;
      if (heron.delay < HERONS.takeoffHeed) this.play(heron, 'alert');
      return;
    }
    if (heron.current !== 'takeoff') {
      heron.actions.takeoff.timeScale = heron.haste;
      this.play(heron, 'takeoff', Herons.SHORT_FADE);
      this.sound(heron, 'tookOff');
    }
    const { liftAt, climb, speed } = HERONS.takeoff;
    const duration = this.clips.takeoff.duration;
    const time = heron.clock.elapsed * heron.haste;
    const course =
      Math.atan2(heron.targetX - heron.x, heron.targetZ - heron.z) + heron.veer;
    this.turnToward(
      heron,
      heron.x + Math.sin(course),
      heron.z + Math.cos(course),
      Herons.TAKEOFF_TURN * delta,
    );
    if (time > liftAt) {
      const progress = Math.min(1, (time - liftAt) / (duration - liftAt));
      heron.speed = speed * heron.haste * progress;
      heron.y = heron.startY + climb * progress * progress;
      heron.pitch = -0.25 * progress;
      heron.x += Math.sin(heron.yaw) * heron.speed * delta;
      heron.z += Math.cos(heron.yaw) * heron.speed * delta;
    }
    if (time >= duration) {
      enterState(heron.clock, HERON_STATE.fly);
      this.play(heron, 'fly', Herons.SHORT_FADE);
    }
  }

  private updateFly(heron: Heron, delta: number): void {
    const { flight } = HERONS;
    const dx = heron.targetX - heron.x;
    const dz = heron.targetZ - heron.z;
    const distance = Math.hypot(dx, dz);
    const near = Math.min(1, distance / heron.glide);

    const turn = flight.turnRate * (1 + 2 * (1 - near)) * delta;
    const before = heron.yaw;
    this.turnToward(heron, heron.targetX, heron.targetZ, turn);
    const turnRate = Herons.wrap(heron.yaw - before) / Math.max(delta, 1e-4);
    heron.bank +=
      (-turnRate * flight.bank - heron.bank) * Math.min(1, delta * 3);

    const surge = Herons.ACCELERATION * heron.haste ** 2 * delta;
    const approach = Math.min(flight.approachSpeed, heron.cruiseSpeed);
    const wanted = approach + (heron.cruiseSpeed - approach) * near;
    heron.speed += THREE.MathUtils.clamp(wanted - heron.speed, -surge, surge);
    heron.x += Math.sin(heron.yaw) * heron.speed * delta;
    heron.z += Math.cos(heron.yaw) * heron.speed * delta;

    const ground = Math.max(
      this.heightField.getHeight(heron.x, heron.z),
      WATER.level,
    );
    const approachHeight = Math.min(flight.approachHeight, heron.cruiseHeight);
    const height =
      approachHeight + (heron.cruiseHeight - approachHeight) * near;
    const climb = THREE.MathUtils.clamp(
      ground + height - heron.y,
      -Herons.CLIMB_RATE * delta,
      Herons.CLIMB_RATE * delta,
    );
    heron.y = Math.max(
      heron.y + climb,
      ground + Herons.GROUND_CLEARANCE * near,
    );
    heron.pitch = -Math.atan2(climb / Math.max(delta, 1e-4), heron.speed) * 0.6;

    const landingReach = heron.speed * HERONS.landing.touchdown * 0.5;
    if (distance < landingReach + 0.3) {
      heron.startX = heron.x;
      heron.startY = heron.y;
      heron.startZ = heron.z;
      enterState(heron.clock, HERON_STATE.land);
      this.play(heron, 'land', Herons.SHORT_FADE);
      this.sound(heron, 'landed');
    }
  }

  private updateLand(heron: Heron): void {
    const time = heron.clock.elapsed;
    const progress = Math.min(1, time / HERONS.landing.touchdown);
    const ease = 1 - (1 - progress) ** 2;
    heron.x = heron.startX + (heron.targetX - heron.startX) * ease;
    heron.z = heron.startZ + (heron.targetZ - heron.startZ) * ease;
    const ground = this.groundAt(heron.x, heron.z);
    heron.y =
      heron.startY +
      (ground - heron.startY) * THREE.MathUtils.smoothstep(progress, 0, 1);
    heron.bank *= 1 - progress;
    heron.pitch *= 1 - progress;
    if (time >= this.clips.land.duration) {
      heron.speed = 0;
      heron.bank = 0;
      heron.pitch = 0;
      heron.solo = false;
      const site = this.siteOf(heron.flock);
      const away = Math.hypot(heron.x - site.x, heron.z - site.z);
      if (away > HERONS.roam + 4) {
        this.pickOffset(heron);
        this.startFlight(
          heron,
          site.x + heron.offsetX,
          site.z + heron.offsetZ,
          false,
          0,
        );
        return;
      }
      this.toIdle(heron);
    }
  }

  private updateDead(delta: number, feet: THREE.Vector3): void {
    for (const heron of this.dead) {
      const { flock } = heron;
      switch (heron.clock.state) {
        case HERON_STATE.dying: {
          tickState(heron.clock, delta);
          const isDown = this.drop(heron, delta);
          heron.speed *= Math.max(0, 1 - delta * 1.5);
          heron.pitch *= Math.max(0, 1 - delta * 4);
          heron.bank *= Math.max(0, 1 - delta * 4);
          if (isDown && heron.clock.elapsed >= this.clips.death.duration) {
            heron.speed = 0;
            heron.timer = HERONS.corpseTime;
            enterState(heron.clock, HERON_STATE.dead);
          }
          if (flock.isActive) {
            this.place(heron);
            heron.mixer.update(heron.animationTime + delta);
            heron.animationTime = 0;
          }
          break;
        }
        case HERON_STATE.dead:
          this.drop(heron, delta);
          if (flock.isActive) this.place(heron);
          heron.timer -= delta;
          if (heron.timer <= 0 && heron !== this.dissolve.body)
            this.hide(heron);
          break;
        case HERON_STATE.gone: {
          heron.timer -= delta;
          if (heron.timer > 0) break;
          const site = this.siteOf(flock);
          const away = HERONS.respawnMinDistance;
          if ((site.x - feet.x) ** 2 + (site.z - feet.z) ** 2 > away * away)
            this.respawn(heron);
          break;
        }
        case HERON_STATE.idle:
        case HERON_STATE.walk:
        case HERON_STATE.drink:
        case HERON_STATE.alert:
        case HERON_STATE.takeoff:
        case HERON_STATE.fly:
        case HERON_STATE.land:
          break;
      }
    }
  }

  private bleed(heron: Heron): void {
    heron.bled = true;
    if (this.isOverDeep(heron)) return;
    const blood = BLOOD.heron;
    this.bloodPools.spawn({
      x: heron.x,
      z: heron.z,
      size: blood.size,
      growTime: blood.growTime,
      linger: blood.linger,
      fade: blood.fade,
      holdWhile: () =>
        heron.clock.state === HERON_STATE.dying ||
        heron.clock.state === HERON_STATE.dead,
    });
  }

  private restY(x: number, z: number): number {
    const ground = this.groundAt(x, z) + this.snowLift(x, z);
    return Math.max(ground, WATER.level - HERONS.floatDepth);
  }

  private isOverDeep({ x, z }: Heron): boolean {
    return this.groundAt(x, z) < WATER.level - HERONS.floatDepth;
  }

  private drop(heron: Heron, delta: number): boolean {
    const rest = this.restY(heron.x, heron.z);
    if (heron.floatTime >= 0) {
      this.float(heron, rest, delta);
      return true;
    }
    if (heron.y > rest) {
      heron.fall += HERONS.gravity * delta;
      heron.y = Math.max(rest, heron.y - heron.fall * delta);
      heron.x += Math.sin(heron.yaw) * heron.speed * delta;
      heron.z += Math.cos(heron.yaw) * heron.speed * delta;
      return heron.y <= rest;
    }
    heron.y = Math.min(rest, heron.y + HERONS.snowRise * delta);
    if (!heron.bled) this.bleed(heron);
    const isInWater = this.groundAt(heron.x, heron.z) < WATER.level;
    if (isInWater && heron.clock.elapsed >= HERONS.plunge.after)
      this.fallIn(heron);
    return true;
  }

  private fallIn(heron: Heron): void {
    const { plunge, splash } = HERONS;
    heron.floatTime = 0;
    heron.impact = Math.min(1, heron.fall / plunge.speed);
    if (!heron.flock.isActive) return;
    const { x, z } = this.splashPoint.setFromMatrixPosition(
      (heron.bodyBone ?? heron.holder).matrixWorld,
    );
    const [calm, full] = splash.size;
    const size = THREE.MathUtils.lerp(calm, full, heron.impact);
    this.foam?.splash(x, z, size, splash.look);
    for (const delay of splash.rings)
      this.foam?.ring({ ...splash.ring, x, z, delay });
    this.sound(heron, 'fellIn');
  }

  private float(heron: Heron, rest: number, delta: number): void {
    heron.floatTime += delta;
    if (!this.isOverDeep(heron)) {
      heron.y = rest;
      return;
    }
    const { plunge, bob } = HERONS;
    const { floatTime, impact, index } = heron;
    const depth = plunge.depth * impact * Math.exp(-plunge.sink * floatTime);
    const sway = THREE.MathUtils.smoothstep(floatTime, 0.4, 2);
    const y =
      rest -
      depth * Math.sin(plunge.rate * floatTime) +
      bob.height * Math.sin(bob.rate * floatTime + index) * sway;
    heron.y = Math.max(y, this.groundAt(heron.x, heron.z));
  }

  private hide(heron: Heron): void {
    enterState(heron.clock, HERON_STATE.gone);
    heron.timer = HERONS.respawnTime;
    showBody(this.root, heron.holder, false);
  }

  private respawn(heron: Heron): void {
    if (heron === this.dissolve.body) this.finishCollect();
    this.dead.delete(heron);
    this.cooldownUntil.delete(heron.index);
    const site = this.siteOf(heron.flock);
    this.pickOffset(heron);
    heron.x = site.x + heron.offsetX;
    heron.z = site.z + heron.offsetZ;
    heron.y = this.groundAt(heron.x, heron.z);
    heron.speed = 0;
    heron.pitch = 0;
    heron.bank = 0;
    heron.fall = 0;
    heron.floatTime = -1;
    heron.hits = 0;
    this.toIdle(heron);
    this.place(heron);
    showBody(this.root, heron.holder, heron.flock.isActive);
  }

  private findCollectable(feet: THREE.Vector3): Heron | null {
    let nearest: Heron | null = null;
    let nearestDistance = HERONS.collectRadius * HERONS.collectRadius;
    for (const heron of this.dead) {
      if (
        heron.clock.state !== HERON_STATE.dead ||
        heron === this.dissolve.body
      )
        continue;
      const distance = (heron.x - feet.x) ** 2 + (heron.z - feet.z) ** 2;
      if (distance > nearestDistance) continue;
      nearest = heron;
      nearestDistance = distance;
    }
    return nearest;
  }

  private finishCollect(): void {
    const heron = this.dissolve.body;
    if (!heron) return;
    this.dissolve.stop();
    if (heron.clock.state === HERON_STATE.dead) this.hide(heron);
  }

  private setCooldown(heron: Heron, time: number): void {
    this.cooldownUntil.set(heron.index, Date.now() + time * 1000);
  }

  private restoreCooldowns(saved: Readonly<Record<string, number>>): void {
    const now = Date.now();
    for (const [key, until] of Object.entries(saved)) {
      if (!key.startsWith(Herons.SAVE_PREFIX) || until <= now) continue;
      const heron = this.herons[Number(key.slice(Herons.SAVE_PREFIX.length))];
      if (!heron) continue;
      this.cooldownUntil.set(heron.index, until);
      enterState(heron.clock, HERON_STATE.gone);
      heron.timer = (until - now) / 1000;
      this.dead.add(heron);
    }
  }

  private hitDistance(
    heron: Heron,
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    length: number,
  ): number {
    const centre = this.centreOf(heron, this.rayCentre);
    const { hitRadius, neckRadius } = HERONS;
    let nearest = raySphere(origin, direction, length, centre, hitRadius);
    for (const bone of heron.neckBones) {
      centre.setFromMatrixPosition(bone.matrixWorld);
      const distance = raySphere(origin, direction, length, centre, neckRadius);
      if (distance >= 0 && (nearest < 0 || distance < nearest))
        nearest = distance;
    }
    return nearest;
  }

  private centreOf(heron: Heron, out: THREE.Vector3): THREE.Vector3 {
    const { bodyCentre } = this;
    const cos = Math.cos(heron.yaw);
    const sin = Math.sin(heron.yaw);
    return out.set(
      heron.x + bodyCentre.x * cos + bodyCentre.z * sin,
      heron.y + bodyCentre.y,
      heron.z - bodyCentre.x * sin + bodyCentre.z * cos,
    );
  }

  private static isAlive(heron: Heron): boolean {
    return heron.clock.state <= HERON_STATE.land;
  }

  private static meshesOf(heron: Heron): THREE.Mesh[] {
    const meshes: THREE.Mesh[] = [];
    heron.model.traverse((child) => {
      if (child instanceof THREE.Mesh) meshes.push(child as THREE.Mesh);
    });
    return meshes;
  }

  private toIdle(heron: Heron): void {
    enterState(heron.clock, HERON_STATE.idle);
    heron.timer = rollRange(HERONS.idleTime, this.random);
    this.play(heron, 'idle');
  }

  private play(
    heron: Heron,
    name: HeronClipName,
    fade: number = HERONS.fade,
  ): void {
    if (heron.current === name) return;
    const from = heron.actions[heron.current];
    const to = heron.actions[name];
    to.reset().play();
    if (
      name === 'idle' ||
      name === 'walk' ||
      name === 'fly' ||
      name === 'alert'
    ) {
      to.time = this.random() * to.getClip().duration;
    }
    to.crossFadeFrom(from, fade, false);
    heron.current = name;
  }

  private turnToward(heron: Heron, x: number, z: number, step: number): number {
    const wanted = Math.atan2(x - heron.x, z - heron.z);
    const off = Herons.wrap(wanted - heron.yaw);
    heron.yaw += THREE.MathUtils.clamp(off, -step, step);
    return Math.abs(off) - Math.min(Math.abs(off), step);
  }

  private pickSpot(heron: Heron, toDrink: boolean): boolean {
    const site = this.siteOf(heron.flock);
    const leash = HERONS.roam;
    for (let i = 0; i < Herons.SPOT_TRIES; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = 1 + this.random() * (HERONS.walkReach - 1);
      const x = heron.x + Math.sin(angle) * reach;
      const z = heron.z + Math.cos(angle) * reach;
      if ((x - site.x) ** 2 + (z - site.z) ** 2 > leash * leash) continue;
      const height = this.heightField.getHeight(x, z) - WATER.level;
      if (
        height < -HERONS.ground.wadeDepth ||
        height > HERONS.ground.bankHeight
      )
        continue;
      if (toDrink && height > HERONS.ground.drinkHeight) continue;
      if (this.isCrowded(heron, x, z)) continue;
      if (this.regions.borderDistance(x, z) < HERONS.borderMargin) continue;
      heron.targetX = x;
      heron.targetZ = z;
      return true;
    }
    return false;
  }

  private pickHop(heron: Heron): boolean {
    const site = this.siteOf(heron.flock);
    const { ground } = HERONS;
    for (let i = 0; i < Herons.SPOT_TRIES; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = rollRange(HERONS.solo.reach, this.random);
      const x = heron.x + Math.sin(angle) * reach;
      const z = heron.z + Math.cos(angle) * reach;
      if ((x - site.x) ** 2 + (z - site.z) ** 2 > HERONS.roam * HERONS.roam)
        continue;
      const height = this.heightField.getHeight(x, z) - WATER.level;
      if (height < -ground.wadeDepth || height > ground.bankHeight) continue;
      if (this.isCrowded(heron, x, z)) continue;
      if (this.regions.borderDistance(x, z) < HERONS.borderMargin) continue;
      this.startFlight(heron, x, z, true, 0);
      return true;
    }
    return false;
  }

  private pickOffset(heron: Heron): void {
    const site = this.siteOf(heron.flock);
    for (let i = 0; i < Herons.SPOT_TRIES; i++) {
      const angle = this.random() * Math.PI * 2;
      const reach = Math.sqrt(this.random()) * HERONS.spread;
      const x = Math.sin(angle) * reach;
      const z = Math.cos(angle) * reach;
      const height =
        this.heightField.getHeight(site.x + x, site.z + z) - WATER.level;
      if (
        height < -HERONS.ground.wadeDepth ||
        height > HERONS.ground.bankHeight
      )
        continue;
      if (this.isCrowded(heron, site.x + x, site.z + z)) continue;
      if (
        this.regions.borderDistance(site.x + x, site.z + z) <
        HERONS.borderMargin
      )
        continue;
      heron.offsetX = x;
      heron.offsetZ = z;
      return;
    }
    heron.offsetX = 0;
    heron.offsetZ = 0;
  }

  private isCrowded(heron: Heron, x: number, z: number): boolean {
    const space = HERONS.personalSpace * HERONS.personalSpace;
    const site = this.siteOf(heron.flock);
    return heron.flock.members.some((other) => {
      if (other === heron) return false;
      const ox = site.x + other.offsetX;
      const oz = site.z + other.offsetZ;
      return (
        (other.x - x) ** 2 + (other.z - z) ** 2 < space ||
        (other.targetX - x) ** 2 + (other.targetZ - z) ** 2 < space ||
        (ox - x) ** 2 + (oz - z) ** 2 < space
      );
    });
  }

  private isTaken(site: number, flock: HeronFlock): boolean {
    return this.flocks.some((other) => other !== flock && other.site === site);
  }

  private siteOf(flock: HeronFlock): HeronSite {
    const site = this.sites[flock.site];
    if (!site) throw new Error(`Heron site ${String(flock.site)} missing`);
    return site;
  }

  private groundAt(x: number, z: number): number {
    return this.heightField.getHeight(x, z);
  }

  private place(heron: Heron): void {
    heron.holder.position.set(heron.x, heron.y, heron.z);
    heron.holder.rotation.set(heron.pitch, heron.yaw, heron.bank);
  }

  private tintedMaterial(
    source: THREE.MeshStandardMaterial,
  ): THREE.MeshLambertMaterial {
    const material = new THREE.MeshLambertMaterial({
      map: source.map,
      color: source.color,
    });
    const { tint } = HERONS;
    const morph = pickWeighted<HeronMorph>(tint.morphs, this.random);
    const body = new THREE.Color(morph.color).multiplyScalar(
      (1 + (this.random() * 2 - 1) * tint.value) / tint.plumageLuma,
    );
    const saturation = new THREE.Vector2(...tint.plumageSaturation);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHeronBody = { value: body };
      shader.uniforms.uHeronFlatten = { value: morph.flatten };
      shader.uniforms.uHeronLuma = { value: tint.plumageLuma };
      shader.uniforms.uHeronSaturation = { value: saturation };
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${fragmentPars}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\n${map}`);
    };
    material.customProgramCacheKey = () => 'heronTint';
    return material;
  }

  private static findMaterial(
    source: THREE.Object3D,
  ): THREE.MeshStandardMaterial {
    const found: THREE.MeshStandardMaterial[] = [];
    source.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const materials: unknown[] = Array.isArray(child.material)
        ? child.material
        : [child.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial)
          found.push(material);
      }
    });
    const [material] = found;
    if (!material) throw new Error('Heron material missing');
    return material;
  }

  private static findClips(
    animations: readonly THREE.AnimationClip[],
  ): Record<HeronClipName, THREE.AnimationClip> {
    const clips = {} as Record<HeronClipName, THREE.AnimationClip>;
    for (const name of Object.keys(CLIPS) as HeronClipName[]) {
      const clip = animations.find((candidate) =>
        CLIPS[name].test(candidate.name),
      );
      if (!clip) throw new Error(`Heron clip ${name} missing`);
      clips[name] = clip;
    }
    return clips;
  }

  private static wrap(angle: number): number {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }
}
