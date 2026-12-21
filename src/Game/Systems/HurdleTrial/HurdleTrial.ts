import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { HORSE } from '../../../Config/horse';
import { HURDLE_TRIAL } from '../../../Config/hurdleTrial';
import type {
  HurdleFailure,
  HurdleGuide,
  HurdleSpot,
  HurdleTrialEvents,
  HurdleTrialPhase,
  HurdleTrialSetup,
} from '../../../Types/hurdleTrial';
import type { TrialTimerView } from '../../../Types/shrineHud';
import type { TrialTally } from '../../../Types/trialTally';
import EventEmitter from '../../Core/EventEmitter';
import type Player from '../../Entities/Player/Player';
import type NavGrid from '../../Sim/Navigation/NavGrid';
import type HeightField from '../../World/Terrain/HeightField';
import type Horse from '../Horse/Horse';
import FinishFlag from './FinishFlag';
import HurdleBodies from './HurdleBodies';
import HurdleMesh from './HurdleMesh';
import StartGate from './StartGate';

export default class HurdleTrial {
  private static readonly UP = new THREE.Vector3(0, 1, 0);

  private readonly player: Player;
  private readonly horse: Horse;
  private readonly heightField: HeightField;
  private readonly mesh: HurdleMesh;
  private readonly flag: FinishFlag;
  private readonly bodies: HurdleBodies;
  private readonly gate: StartGate;
  private readonly isCleared: boolean[]; // per hurdle, this run
  private readonly area: THREE.Box2; // x, z she may ride in during a run
  private readonly middle: THREE.Vector2; // x, z of the course
  private readonly from: THREE.Vector2; // Horo's x, z last frame
  private readonly to: THREE.Vector2;
  private fastest: number | null; // s, best win so far
  private phase: HurdleTrialPhase;
  private time: number; // s, for the flag's cloth
  private phaseTime: number; // s since the countdown or the run began
  private counted: number; // whole seconds of the countdown last told
  private isReturned: boolean; // this countdown follows a retry, so the view comes back from dark

  public readonly group: THREE.Group;
  public readonly events: EventEmitter<HurdleTrialEvents>;
  public isDone: boolean; // won at least once

  public constructor({
    scene,
    physics,
    player,
    horse,
    heightField,
    navGrids,
    model,
  }: HurdleTrialSetup) {
    this.player = player;
    this.horse = horse;
    this.heightField = heightField;
    this.group = new THREE.Group();
    this.group.name = 'hurdleTrial';
    this.events = new EventEmitter();
    const { hurdles, flag, start } = HURDLE_TRIAL;
    const matrices = hurdles.map((spot) => this.place(spot));
    const flagMatrix = this.place(flag);
    this.mesh = new HurdleMesh(
      HurdleTrial.findMesh(model, 'hurdle'),
      matrices,
      this.group,
    );
    this.flag = new FinishFlag(
      HurdleTrial.findMesh(model, 'finish_pole'),
      HurdleTrial.findMesh(model, 'finish_flag'),
      flagMatrix,
      this.group,
    );
    const gateMatrix = this.place(start, HURDLE_TRIAL.gatePost.offset);
    this.gate = new StartGate(
      HurdleTrial.findMesh(model, 'start_gate'),
      HurdleTrial.findMesh(model, 'start_banner'),
      gateMatrix,
      this.group,
    );
    this.bodies = new HurdleBodies(physics, matrices, gateMatrix, flagMatrix);
    this.isCleared = hurdles.map(() => false);
    this.area = HurdleTrial.courseArea();
    this.middle = this.area.getCenter(new THREE.Vector2());
    this.from = new THREE.Vector2();
    this.to = new THREE.Vector2();
    this.phase = 'idle';
    this.time = 0;
    this.phaseTime = 0;
    this.counted = 0;
    this.isReturned = false;
    this.fastest = null;
    this.isDone = false;
    for (const grid of navGrids) HurdleTrial.block(grid);
    this.setGroup(scene);
  }

  public get count(): TrialTally {
    return {
      taken: this.isCleared.filter(Boolean).length,
      total: this.isCleared.length,
    };
  }

  public get best(): number | null {
    return this.fastest;
  }

  public set best(best: number | null) {
    this.fastest = best;
    this.flag.show(best);
  }

  public get canStart(): boolean {
    const { start } = HURDLE_TRIAL;
    return (
      this.phase === 'idle' &&
      this.horse.isRiding &&
      !this.player.isControlLocked &&
      this.distanceTo(start) <= start.radius
    );
  }

  public get isActive(): boolean {
    return this.phase !== 'idle';
  }

  public get isOver(): boolean {
    return this.phase === 'over';
  }

  public get canAnswer(): boolean {
    return this.isOver && this.phaseTime >= HURDLE_TRIAL.answerAfter;
  }

  public get canRestart(): boolean {
    return (
      this.phase === 'running' && this.phaseTime >= HURDLE_TRIAL.restartAfter
    );
  }

  public get cover(): number {
    const share = Math.min(1, this.phaseTime / HURDLE_TRIAL.fade);
    if (this.phase === 'resetting') return share;
    return this.phase === 'countdown' && this.isReturned ? 1 - share : 0;
  }

  public get timer(): TrialTimerView | null {
    const { timeLimit, urgentUnder } = HURDLE_TRIAL;
    if (this.phase === 'idle' || this.phase === 'over') return null;
    const spent = this.phase === 'running' ? this.phaseTime : 0;
    const left = Math.max(0, timeLimit - spent);
    const seconds = Math.ceil(left);
    return {
      fraction: left / timeLimit,
      label: `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`,
      isUrgent: left <= urgentUnder,
    };
  }

  public get guide(): HurdleGuide | null {
    const { horse, player } = this;
    if (this.isActive) return null;
    if (this.distanceTo(HURDLE_TRIAL.start) > HURDLE_TRIAL.guideNear)
      return null;
    if (!horse.isUnlocked) return 'locked';
    if (horse.isRiding) return this.canStart ? 'ready' : 'gate';
    const away = horse.group.position.distanceTo(player.position);
    return away > HORSE.call.hintPast ? 'call' : 'mount';
  }

  public tryStart(): boolean {
    if (!this.canStart) return false;
    this.isReturned = false;
    this.startCountdown();
    return true;
  }

  public retry(): void {
    if (this.isOver) this.events.emit('closed', null);
    this.clear();
    this.phase = 'resetting';
    this.phaseTime = 0;
    this.player.isControlLocked = true;
  }

  public leave(): void {
    if (!this.isOver) return;
    this.stop();
    this.clear();
    this.events.emit('closed', null);
  }

  public win(): void {
    const time = this.phaseTime;
    const isFirst = !this.isDone;
    const isRecord =
      this.phase === 'running' &&
      (this.fastest === null || time < this.fastest);
    if (isRecord) this.best = time;
    this.isDone = true;
    this.end();
    this.events.emit('completed', { ...this.count, time, isFirst, isRecord });
  }

  public visitStart(): void {
    const { x, z, yaw } = HURDLE_TRIAL.start;
    this.events.emit('visit', {
      spot: new THREE.Vector3(x, this.heightField.getHeight(x, z), z),
      yaw,
    });
  }

  public update(delta: number): void {
    this.time += delta;
    const { x, z } = this.horse.group.position;
    this.to.set(x, z);
    if (this.phase === 'countdown') this.countDown(delta);
    else if (this.phase === 'running') this.race(delta);
    else if (this.phase === 'over') this.awaitAnswer(delta);
    else if (this.phase === 'resetting') this.reset(delta);
    this.from.copy(this.to);
    this.mesh.update(delta, this.isCleared);
    this.flag.update(this.time);
    const { x: middleX, y: middleZ } = this.middle;
    this.group.visible =
      this.distanceTo({ x: middleX, z: middleZ }) < HURDLE_TRIAL.cullDistance;
  }

  public destroy(): void {
    this.stop();
    this.mesh.destroy();
    this.flag.destroy();
    this.bodies.destroy();
    this.gate.destroy();
    this.events.destroy();
    this.group.removeFromParent();
  }

  private setGroup(scene: THREE.Scene): void {
    scene.add(this.group);
  }

  private startCountdown(): void {
    this.clear();
    this.phase = 'countdown';
    this.phaseTime = 0;
    this.counted = HURDLE_TRIAL.countdown + 1;
    this.player.isControlLocked = true;
  }

  private awaitAnswer(delta: number): void {
    this.phaseTime += delta;
    if (this.player.isDowned) this.leave();
  }

  private reset(delta: number): void {
    const { start, fade } = HURDLE_TRIAL;
    this.phaseTime += delta;
    if (this.phaseTime < fade) return;
    this.horse.rideFrom(start);
    this.isReturned = true;
    this.startCountdown();
    this.events.emit('returned', { yaw: start.yaw });
  }

  private countDown(delta: number): void {
    if (!this.horse.isRiding) {
      this.stop();
      this.events.emit('cancelled', null);
      return;
    }
    this.phaseTime += delta;
    const left = Math.ceil(HURDLE_TRIAL.countdown - this.phaseTime);
    if (left > 0) {
      if (left < this.counted) this.events.emit('counted', left);
      this.counted = left;
      return;
    }
    this.player.isControlLocked = false;
    this.phase = 'running';
    this.phaseTime = 0;
    this.events.emit('started', null);
  }

  private race(delta: number): void {
    this.phaseTime += delta;
    if (!this.horse.isRiding) {
      this.fail('dismounted');
      return;
    }
    if (!this.area.containsPoint(this.to)) {
      this.fail('left');
      return;
    }
    if (this.phaseTime >= HURDLE_TRIAL.timeLimit) {
      this.fail('time');
      return;
    }
    if (this.horse.isJumping) this.takeCrossed();
    if (this.isCleared.every(Boolean)) this.win();
  }

  private takeCrossed(): void {
    for (const [index, spot] of HURDLE_TRIAL.hurdles.entries()) {
      if (this.isCleared[index] || !this.isCrossed(spot)) continue;
      this.isCleared[index] = true;
      this.mesh.flash(index);
      this.events.emit('cleared', this.count);
    }
  }

  private isCrossed({ x, z, yaw }: HurdleSpot): boolean {
    const { from, to } = this;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const before = (from.x - x) * sin + (from.y - z) * cos;
    const after = (to.x - x) * sin + (to.y - z) * cos;
    if (before === after || before * after > 0) return false;
    const share = before / (before - after);
    const across =
      (from.x + (to.x - from.x) * share - x) * cos -
      (from.y + (to.y - from.y) * share - z) * sin;
    return Math.abs(across) <= HURDLE_TRIAL.gap;
  }

  private fail(reason: HurdleFailure): void {
    const { count, phaseTime: time } = this;
    const { isDowned, isControlLocked } = this.player;
    const isTakenAway =
      reason === 'dismounted' && !this.area.containsPoint(this.to);
    if (isDowned || isControlLocked || isTakenAway) this.stop();
    else this.end();
    this.clear();
    this.events.emit('failed', { ...count, time, reason });
  }

  private end(): void {
    this.phase = 'over';
    this.phaseTime = 0;
    this.player.isControlLocked = true;
  }

  private stop(): void {
    const isLocking = this.phase !== 'idle' && this.phase !== 'running';
    if (isLocking) this.player.isControlLocked = false;
    this.phase = 'idle';
    this.phaseTime = 0;
  }

  private clear(): void {
    this.isCleared.fill(false);
  }

  private distanceTo({ x, z }: { x: number; z: number }): number {
    const { position } = this.player;
    return Math.hypot(position.x - x, position.z - z);
  }

  private place(
    { x, z, yaw }: HurdleSpot,
    offset: number = HURDLE_TRIAL.post.offset,
  ): THREE.Matrix4 {
    const { sink } = HURDLE_TRIAL;
    const alongX = Math.cos(yaw) * offset;
    const alongZ = -Math.sin(yaw) * offset;
    const ground = Math.min(
      this.heightField.getHeight(x + alongX, z + alongZ),
      this.heightField.getHeight(x - alongX, z - alongZ),
    );
    return new THREE.Matrix4()
      .makeRotationAxis(HurdleTrial.UP, yaw)
      .setPosition(x, ground - sink, z);
  }

  private static block(grid: NavGrid): void {
    const { hurdles, start, post, gatePost, navRadius, flag, pole } =
      HURDLE_TRIAL;
    for (const { x, z, yaw } of hurdles)
      for (const side of [-post.offset, 0, post.offset])
        grid.blockRound(
          x + Math.cos(yaw) * side,
          z - Math.sin(yaw) * side,
          navRadius,
        );
    for (const side of [-gatePost.offset, gatePost.offset])
      grid.blockRound(
        start.x + Math.cos(start.yaw) * side,
        start.z - Math.sin(start.yaw) * side,
        navRadius,
      );
    grid.blockRound(flag.x, flag.z, pole.radius + navRadius);
  }

  private static findMesh(model: GLTF, name: string): THREE.Mesh {
    const found = model.scene.getObjectByName(name);
    if (found instanceof THREE.Mesh) return found as THREE.Mesh;
    throw new Error(`Hurdle model has no ${name}`);
  }

  private static courseArea(): THREE.Box2 {
    const { hurdles, start, flag, areaMargin } = HURDLE_TRIAL;
    return new THREE.Box2()
      .setFromPoints(
        [...hurdles, start, flag].map(({ x, z }) => new THREE.Vector2(x, z)),
      )
      .expandByScalar(areaMargin);
  }
}
