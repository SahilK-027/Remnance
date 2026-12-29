import * as THREE from 'three';
import { SWORD } from '../../../Config/sword';
import type { SoundName } from '../../../Types/audio';
import type { PlayerGait } from '../../../Types/player';
import type {
  SlashLook,
  SwordClip,
  SwordCoil,
  SwordCut,
  SwordEvents,
  SwordFoe,
  SwordForm,
  SwordHit,
  SwordSetup,
  SwordSwing,
} from '../../../Types/sword';
import type { FoeSpot } from '../../../Types/wolves';
import EventEmitter from '../../Core/EventEmitter';
import type Input from '../../Core/Input';
import type Player from '../../Entities/Player/Player';
import { shortestAngle } from '../../Utils/angle';
import { disposeModel } from '../../Utils/disposeModel';

type SwordState = 'away' | 'ready' | 'cut' | 'coil' | 'spin';

type SwordOrder = 'cut' | 'coil';

export default class Sword {
  private static readonly CUTTING: PlayerGait = {
    pace: SWORD.pace.cut,
    stride: SWORD.pace.cut,
    canSprint: false,
  };
  private static readonly SPRINT_CUTTING: PlayerGait = {
    pace: SWORD.pace.sprintCut,
    stride: SWORD.pace.sprintCut,
    canSprint: false,
  };
  private static readonly BACKING: PlayerGait = {
    pace: SWORD.pace.back,
    stride: -SWORD.pace.back, // the run played backwards
    canSprint: false,
  };
  private static readonly COILING: PlayerGait = {
    pace: SWORD.pace.coil,
    stride: SWORD.pace.coil,
    canSprint: true,
  };
  private static readonly LEAPING: PlayerGait = {
    pace: SWORD.pace.leap,
    stride: SWORD.pace.leapLegs,
    canSprint: true,
  };
  private static readonly LANDING: PlayerGait = {
    pace: SWORD.pace.land,
    stride: SWORD.pace.land,
    canSprint: true,
  };

  private static readonly LEAST_STEP = 0.1; // a step takes at least this, so it never jerks

  private readonly player: Player;
  private readonly input: Input;
  private readonly findFoe: SwordSetup['findFoe'];
  private readonly forms: readonly SwordForm[];
  private current: SwordForm;
  private state: SwordState;
  private time: number; // time in the state, in clip time for cuts and spins
  private lastCut: SwordCut | null; // the blade still rests where this cut left it
  private pressTime: number | null; // how long an undecided press has been held
  private isWindingUp: boolean; // the press started a cut from rest that may still turn into a spin
  private order: SwordOrder | null; // decided, waits for the move under way to let go
  private coil: SwordCoil;
  private isStraining: boolean;
  private isAirCoil: boolean; // wound up in a jump, so it spins on its own
  private hasAirAttacked: boolean;
  private isSprintCut: boolean;
  private isBacking: boolean; // steps away from the enemy while still facing it
  private leapTime: number | null;
  private blow: number; // sent out negative, since mounts count their blows up from 1
  private heardBlow: number; // the last one whose swing was heard
  private foe: SwordFoe | null; // the animal this attack goes for
  private isLocked: boolean; // near enough for the next attack to land

  public readonly events: EventEmitter<SwordEvents>;

  public constructor({ player, input, forms, clips, findFoe }: SwordSetup) {
    this.player = player;
    this.input = input;
    this.findFoe = findFoe;
    this.forms = forms;
    [this.current] = forms;
    this.events = new EventEmitter();
    this.state = 'away';
    this.time = 0;
    this.lastCut = null;
    this.pressTime = null;
    this.isWindingUp = false;
    this.order = null;
    this.coil = 'coil';
    this.isStraining = false;
    this.isAirCoil = false;
    this.hasAirAttacked = false;
    this.isSprintCut = false;
    this.isBacking = false;
    this.leapTime = null;
    this.blow = 0;
    this.heardBlow = 0;
    this.foe = null;
    this.isLocked = false;
    player.swordPose.learn(clips);
    for (const form of forms) this.setModel(form);
  }

  public get models(): readonly THREE.Object3D[] {
    return this.forms.map(({ model }) => model.scene);
  }

  public get isOut(): boolean {
    return this.state !== 'away';
  }

  public get held(): THREE.Object3D {
    return this.current.model.scene;
  }

  public get swing(): SwordSwing | null {
    const look = this.isWindingUp ? null : this.slashLook;
    if (!look) return null;
    return { look, time: this.time, blow: this.blow };
  }

  public get canTakeOut(): boolean {
    const { player } = this;
    return !(
      player.isCarried ||
      player.isGliding ||
      player.isSwimming ||
      player.isSlipping ||
      player.isDowned ||
      player.isControlLocked
    );
  }

  public get target(): FoeSpot | null {
    return this.isLocked && this.foe ? this.foe.spot : null;
  }

  public isCutting(lead: number): boolean {
    const hit = this.lastCut?.hit;
    return (
      this.state === 'cut' &&
      !!hit &&
      this.time >= hit.from - lead &&
      this.time <= hit.to
    );
  }

  public setForm(index: number): void {
    const form = this.forms[index];
    if (!form || form === this.current) return;
    this.current.model.scene.visible = false;
    this.current = form;
    form.model.scene.visible = this.isOut;
  }

  public takeOut(): void {
    if (this.isOut || !this.canTakeOut) return;
    this.enter('ready');
    this.lastCut = null;
    this.hasAirAttacked = false;
    this.player.isSwordOut = true;
    this.player.swordPose.isHeld = true;
    this.current.model.scene.visible = true;
    this.events.emit('drawn', this.current.wield.sounds.draw);
  }

  public putAway(): void {
    if (!this.isOut) return;
    this.enter('away');
    this.clearPress();
    this.leapTime = null;
    const { player } = this;
    const { swordPose } = player;
    player.isSwordOut = false;
    player.setGait(null);
    player.setDrive(null);
    this.foe = null;
    this.isLocked = false;
    swordPose.isHeld = false;
    swordPose.isAttacking = false;
    swordPose.lean = 0;
    swordPose.bank = 0;
    this.current.model.scene.visible = false;
  }

  public press(): void {
    const { player, state } = this;
    if (!this.isOut || state === 'coil' || this.pressTime !== null) return;
    if (player.isAirborne) {
      if (this.hasAirAttacked) return;
      this.hasAirAttacked = true;
    }
    this.pressTime = 0;
    this.order = null;
    if (state !== 'ready' || this.isChained) return;
    this.isWindingUp = true;
    this.startCut(SWORD.cuts[0]);
  }

  public update(delta: number): void {
    if (!this.isOut) return;
    if (!this.canTakeOut) {
      this.putAway();
      this.events.emit('interrupted');
      return;
    }
    if (!this.player.isAirborne) this.hasAirAttacked = false;
    this.time += delta * this.rate;
    if (this.leapTime !== null) this.leapTime += delta;
    this.updatePress(delta);
    this.updateState();
    this.updateAim();
    this.updateBody(delta);
  }

  public destroy(): void {
    this.putAway();
    for (const model of this.models) {
      model.removeFromParent();
      disposeModel(model);
    }
    this.events.destroy();
  }

  private get isTravelling(): boolean {
    return this.player.isMoving || this.player.isAirborne;
  }

  private get slashLook(): SlashLook | null {
    if (this.state === 'spin') return SWORD.spin.slash;
    return this.state === 'cut' ? (this.lastCut?.slash ?? null) : null;
  }

  private get isChained(): boolean {
    return (
      this.state === 'ready' &&
      this.lastCut !== null &&
      this.time < SWORD.chainGrace
    );
  }

  private get rate(): number {
    if (this.state !== 'cut') return 1;
    const { pace = 1 } = this.current.wield;
    return this.player.isExhausted ? pace * SWORD.pace.tiredCut : pace;
  }

  private enter(state: SwordState): void {
    this.state = state;
    this.time = 0;
  }

  private clearPress(): void {
    this.pressTime = null;
    this.isWindingUp = false;
    this.order = null;
  }

  private updatePress(delta: number): void {
    if (this.pressTime === null) return;
    this.pressTime += delta;
    const isHeld = this.current.wield.canSpin && this.input.isHeld('weapon');
    if (isHeld && this.pressTime < SWORD.tapTime) return;
    this.pressTime = null;
    const isSpin = isHeld && this.player.canSpend(SWORD.spin.cost);
    if (isHeld && !isSpin) this.events.emit('spinDenied');
    if (this.isWindingUp) {
      this.isWindingUp = false;
      if (!isSpin) return;
      this.lastCut = null;
      this.startCoil();
      return;
    }
    this.order = isSpin ? 'coil' : 'cut';
  }

  private updateState(): void {
    switch (this.state) {
      case 'away':
        return;
      case 'ready':
        this.followOrder();
        return;
      case 'cut':
        this.updateCut();
        return;
      case 'coil':
        this.updateCoil();
        return;
      case 'spin':
        this.updateSpin();
        return;
      default: {
        const unknown: never = this.state;
        throw new Error(`Unknown sword state "${String(unknown)}"`);
      }
    }
  }

  private updateCut(): void {
    const cut = this.lastCut;
    if (!cut) return;
    if (!this.isWindingUp) {
      const { swing, heavy } = this.current.wield.sounds;
      this.swingOut(cut.hit, cut.clip, cut === SWORD.cuts[2] ? heavy : swing);
      this.strike(cut.hit);
    }
    if (this.time >= cut.next && this.followOrder()) return;
    if (this.time >= cut.length) this.enter('ready');
  }

  private updateCoil(): void {
    const { player, coil } = this;
    const ready = this.isAirCoil ? SWORD.spin.airCoil : SWORD.coilReady[coil];
    const isLet = this.isAirCoil || !this.input.isHeld('weapon');
    if (isLet && this.time >= ready) {
      const fits =
        !player.isAirborne || player.timeToLand >= SWORD.spin.airTime;
      if (fits) {
        this.startSpin();
        return;
      }
    }
    if (!player.isAirborne) this.isAirCoil = false;
    const length = player.swordPose.lengthOf(coil);
    if (this.isStraining || this.time < length) return;
    this.isStraining = true;
    player.swordPose.play('strain', SWORD.coilFade);
  }

  private updateSpin(): void {
    const { spin } = SWORD;
    this.swingOut(spin.hit, 'spin', this.current.wield.sounds.spin);
    this.strike(spin.hit);
    if (this.time >= spin.next && this.followOrder()) return;
    const length = this.isTravelling ? spin.travelLength : spin.length;
    if (this.time < length) return;
    this.enter('ready');
    this.followOrder();
  }

  private followOrder(): boolean {
    const { order } = this;
    if (!order) return false;
    this.order = null;
    if (order === 'coil' && this.player.canSpend(SWORD.spin.cost))
      this.startCoil();
    else this.startCut(this.nextCut());
    return true;
  }

  private nextCut(): SwordCut {
    const [first, second, third] = SWORD.cuts;
    if (this.lastCut === first) return second;
    return this.lastCut === second ? third : first;
  }

  private startCut(cut: SwordCut): void {
    this.isSprintCut = this.player.isSprinting;
    this.lastCut = cut;
    this.blow++;
    this.pickFoe();
    this.enter('cut');
    this.player.swordPose.play(cut.clip, SWORD.cutFade);
  }

  private startCoil(): void {
    const { player, lastCut } = this;
    const fresh: SwordCoil = this.isTravelling ? 'coilRun' : 'coil';
    this.coil = lastCut?.coil ?? fresh;
    this.isStraining = false;
    this.isAirCoil = player.isAirborne;
    this.lastCut = null;
    this.enter('coil');
    player.swordPose.play(this.coil, SWORD.coilFade);
  }

  private startSpin(): void {
    const { player } = this;
    const { cost, restTime, fade } = SWORD.spin;
    player.spendStamina(cost, restTime);
    this.isAirCoil = false;
    this.blow++;
    this.pickFoe();
    this.leapTime = this.isTravelling ? 0 : null;
    this.enter('spin');
    player.swordPose.play('spin', fade);
  }

  private pickFoe(): void {
    const { position, steering } = this.player;
    const { x, y, z } = position;
    this.foe = this.findFoe({
      x,
      y,
      z,
      heading: steering,
      last: this.foe?.spot ?? null,
    });
  }

  private updateAim(): void {
    const { player, state } = this;
    const { steering } = player;
    const isCoiled = state === 'coil';
    if (isCoiled || state === 'ready') this.pickFoe();
    this.updateLock();
    this.isBacking = false;
    const { foe } = this;
    const hit = this.aimedHit();
    const isCharging = isCoiled || this.isWindingUp;
    const isDone = isCharging
      ? steering !== null
      : hit !== null && this.time > hit.to;
    if (!foe || !hit || isDone) {
      player.setDrive(null);
      return;
    }
    const dx = foe.spot.x - player.position.x;
    const dz = foe.spot.z - player.position.z;
    const yaw = Math.atan2(dx, dz);
    const aside =
      steering === null ? 0 : Math.abs(shortestAngle(steering, yaw));
    const isLeaving = aside > SWORD.aim.toward;
    if (isLeaving && state === 'spin') {
      player.setDrive(null);
      return;
    }
    this.isBacking = aside > Math.PI / 2;
    const gap = foe.isChased ? Math.hypot(dx, dz) - SWORD.aim.stop : 0;
    const isFree = isCharging || isLeaving;
    player.setDrive({ yaw, speed: isFree ? null : this.stepSpeed(gap, hit) });
  }

  private updateLock(): void {
    const { foe, player } = this;
    const { flier, keep } = SWORD.lock;
    if (!foe || (foe.isFlier && !this.isAtBladeHeight(foe.spot.y))) {
      this.isLocked = false;
      return;
    }
    const within = foe.isFlier ? flier.within : SWORD.lock.within;
    const distance = Math.hypot(
      foe.spot.x - player.position.x,
      foe.spot.z - player.position.z,
    );
    this.isLocked = distance <= within + (this.isLocked ? keep : 0);
  }

  private isAtBladeHeight(y: number): boolean {
    const { margin } = SWORD.lock.flier;
    const height = y - this.player.position.y;
    return (
      height > SWORD.blade.low - margin && height < SWORD.blade.high + margin
    );
  }

  private aimedHit(): SwordHit | null {
    switch (this.state) {
      case 'cut':
        return this.lastCut?.hit ?? null;
      case 'coil':
      case 'spin':
        return SWORD.spin.hit;
      case 'away':
      case 'ready':
        return null;
    }
  }

  private stepSpeed(gap: number, hit: SwordHit): number {
    const { speed, leastSpeed } = SWORD.aim;
    const left = Math.max(Sword.LEAST_STEP, hit.from - this.time);
    const wanted = Math.min(speed, gap / left);
    return wanted < leastSpeed ? 0 : wanted;
  }

  private swingOut(
    { from }: SwordHit,
    clip: SwordClip,
    sound: SoundName,
  ): void {
    if (this.heardBlow === this.blow || this.time < from - SWORD.swingLead)
      return;
    this.heardBlow = this.blow;
    this.events.emit('swung', { clip, sound });
  }

  private strike({ from, to, ahead, radius, hits, shove }: SwordHit): void {
    if (this.time < from || this.time > to) return;
    const { position, facing } = this.player;
    const { wield } = this.current;
    this.events.emit('struck', {
      id: -this.blow,
      x: position.x + Math.sin(facing) * ahead,
      y: position.y,
      z: position.z + Math.cos(facing) * ahead,
      radius,
      yaw: facing,
      shove: shove * wield.shove,
      isToss: false,
      hits: hits * wield.power,
      sound: wield.sounds.hit,
      low: position.y + SWORD.blade.low,
      high: position.y + SWORD.blade.high,
      isSpin: this.state === 'spin',
    });
  }

  private updateBody(delta: number): void {
    const { player, state, isTravelling } = this;
    const { swordPose } = player;
    player.setGait(this.gait());
    swordPose.isAttacking = state !== 'ready' || this.pressTime !== null;
    swordPose.isTravelling = isTravelling;
    swordPose.rate = this.rate;
    swordPose.turnShare = this.turnShare();
    const { leap, bank, coil, until, rate } = SWORD.lean;
    const isLeaping = this.leapTime !== null && this.leapTime < until;
    const isLeaning = state === 'coil' && isTravelling;
    const { damp } = THREE.MathUtils;
    swordPose.lean = damp(
      swordPose.lean,
      isLeaping ? leap : isLeaning ? coil : 0,
      rate,
      delta,
    );
    swordPose.bank = damp(swordPose.bank, isLeaping ? bank : 0, rate, delta);
  }

  private turnShare(): number {
    if (this.state === 'spin') return 1;
    return this.state === 'coil' ? SWORD.pose.coilTurn : 0;
  }

  private gait(): PlayerGait | null {
    const { leapTime, state } = this;
    if (leapTime !== null) {
      if (leapTime < SWORD.pace.leapTime) return Sword.LEAPING;
      if (leapTime < SWORD.pace.landTime) return Sword.LANDING;
      this.leapTime = null;
    }
    if (state === 'coil') return Sword.COILING;
    if (state !== 'cut') return null;
    if (this.isWindingUp) return Sword.COILING;
    if (this.isBacking) return Sword.BACKING;
    return this.isSprintCut ? Sword.SPRINT_CUTTING : Sword.CUTTING;
  }

  private setModel({ model: { scene: model }, wield }: SwordForm): void {
    const { position, rotation, scale } = wield.seat;
    model.position.set(...position);
    model.rotation.set(...rotation);
    model.scale.setScalar(scale);
    model.visible = false;
    model.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const mesh = child as THREE.Mesh;
      const own = mesh.material;
      if (own instanceof THREE.MeshStandardMaterial) {
        mesh.material = new THREE.MeshLambertMaterial({ map: own.map });
        own.dispose();
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    });
    this.player.fade.cover(model);
    this.player.bone(SWORD.bones.hand).add(model);
  }
}
