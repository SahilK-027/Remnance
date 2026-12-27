import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { PlayerAnimationEvents, PlayerClip } from '../../../Types/player';
import EventEmitter from '../../Core/EventEmitter';
import PlayerHold from './PlayerHold';
import PlayerSeat from './PlayerSeat';
import PlayerSword from './PlayerSword';
import PlayerTired from './PlayerTired';

export default class PlayerAnimation {
  private static readonly CLIP_NAMES = {
    idle: 'idle',
    run: 'run',
    sprint: 'sprint',
    jumpInPlace: 'jump_in_place',
    jumpMoving: 'jump_while_run',
    falling: 'falling',
    slipping: 'slipping',
    swim: 'swim',
    swimSprint: 'swim_sprint',
    paddle: 'paddle',
    sittingIdle: 'sitting_idle',
    hanging: 'hanging',
    arrowIdle: 'arrow_idle',
    arrowWalk: 'arrow_walk',
    arrowRun: 'arrow_run',
    arrowDraw: 'arrow_draw',
    arrowRecoil: 'arrow_aim_recoil',
    arrowAimIdle: 'arrow_aim_idle',
    arrowAimForward: 'arrow_aim_walk_forward',
    arrowAimBackward: 'arrow_aim_walk_back',
    arrowAimLeft: 'arrow_aim_walk_left',
    arrowAimRight: 'arrow_aim_walk_right',
    death: 'death',
    arrowDeath: 'arrow_death',
  } as const satisfies Partial<Record<PlayerClip, string>>;
  private static readonly IDLE_ACTIONS = ['idle_look', 'idle_boot'] as const;
  private static readonly RIDE_CLIP_NAMES = {
    rideIdle: 'ride_idle',
    rideWalk: 'ride_walk',
    rideTrot: 'ride_trot',
    rideGallop: 'ride_gallop',
    rideSwim: 'ride_swim',
    rideRear: 'ride_rear',
    rideJump: 'ride_jump',
  } as const satisfies Partial<Record<PlayerClip, string>>; // in a file of their own, loaded with the first mount
  private static readonly ONE_SHOTS: ReadonlySet<PlayerClip> = new Set([
    'jumpInPlace',
    'jumpMoving',
    'arrowDraw',
    'arrowRecoil',
    'death',
    'arrowDeath',
  ]);
  private static readonly GROUNDED: readonly PlayerClip[] = [
    'jumpInPlace',
    'jumpMoving',
  ]; // clips whose baked hip lift is removed, physics lifts Inyo instead
  private static readonly HIPS_TRACK = 'mixamorigHips.position';
  private static readonly UP_AXIS = 2; // hips track component that points up once the rig's root turns it
  private static readonly TAKEOFF_RISE = 0.005; // track units the hips must rise past rest to count as leaving the ground
  private static readonly PACED: readonly PlayerClip[] = [
    'run',
    'sprint',
    'swim',
    'swimSprint',
  ]; // clips that slow with ground speed while exhausted
  private static readonly MIN_FLIGHT_PACE = 0.15; // slowest a jump clip stretches to fill a long fall
  private static readonly PACE_EASE = 3;

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<PlayerClip, THREE.AnimationAction>;
  private readonly clipByAction: Map<THREE.AnimationAction, PlayerClip>;
  private readonly takeoffs: Map<PlayerClip, number>;
  private readonly touchdowns: Map<PlayerClip, number>;
  private readonly idleActions: readonly THREE.AnimationAction[];
  private active: THREE.AnimationAction | null; // an idle action while the current clip stays idle
  private nextIdle: number;
  private idleWait: number;
  private pace: number;
  private targetPace: number;
  public readonly events: EventEmitter<PlayerAnimationEvents>;
  public readonly hold: PlayerHold;
  public readonly seat: PlayerSeat;
  public readonly sword: PlayerSword;
  public readonly tired: PlayerTired;
  public stride: number; // leg speed on top of the pace, the sword sets it
  public current: PlayerClip | null;
  public canFidget: boolean;
  public isFrozen: boolean; // debug: the mixer holds the pose so it can be scrubbed

  public constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.clipByAction = new Map();
    this.takeoffs = new Map();
    this.touchdowns = new Map();
    this.events = new EventEmitter();
    this.hold = new PlayerHold(model);
    this.seat = new PlayerSeat(model);
    this.sword = new PlayerSword(model);
    this.tired = new PlayerTired(model);
    this.stride = 1;
    this.current = null;
    this.isFrozen = false;
    this.pace = 1;
    this.targetPace = 1;
    this.active = null;
    this.nextIdle = 0;
    this.idleWait = PlayerAnimation.nextWait();
    this.canFidget = false;
    this.setActions(PlayerAnimation.CLIP_NAMES, clips);
    this.idleActions = this.createIdleActions(clips);
    this.setStart();
  }

  public learnRiding(clips: readonly THREE.AnimationClip[]): void {
    if (this.actions.has('rideIdle')) return;
    this.setActions(PlayerAnimation.RIDE_CLIP_NAMES, clips);
  }

  public setPace(pace: number): void {
    this.targetPace = pace;
  }

  public play(
    name: PlayerClip,
    fadeTime: number = PLAYER.crossfadeTime,
    restart = false,
  ): void {
    if (name === this.current && !restart) return;
    const next = this.actions.get(name);
    if (!next) return;

    this.change(next, fadeTime);
    this.current = name;
  }

  public follow(name: PlayerClip, phase: number): void {
    const action = this.actions.get(name);
    if (!action) return;
    this.play(name);
    action.timeScale = 0;
    action.time = phase * action.getClip().duration;
  }

  public hasTakenOff(name: PlayerClip): boolean {
    const action = this.actions.get(name);
    const takeoff = this.takeoffs.get(name);
    if (!action || takeoff === undefined) return true;
    return this.current === name && action.time >= takeoff;
  }

  public fitToFlight(timeToGround: number): void {
    if (!this.current) return;
    const action = this.actions.get(this.current);
    const touchdown = this.touchdowns.get(this.current);
    if (!action || touchdown === undefined) return;
    const left = touchdown - action.time;
    if (timeToGround <= 0 || left <= 0) {
      action.timeScale = this.targetPace;
      return;
    }
    action.timeScale = THREE.MathUtils.clamp(
      left / timeToGround,
      PlayerAnimation.MIN_FLIGHT_PACE,
      this.targetPace,
    );
  }

  public scrub(phase: number): void {
    const action = this.active;
    if (!action) return;
    action.time =
      THREE.MathUtils.clamp(phase, 0, 1) * action.getClip().duration;
    this.restorePose();
    this.mixer.update(0);
    this.applyPose(0);
  }

  public update(delta: number): void {
    this.updatePace(delta);
    this.restorePose();
    if (!this.isFrozen) {
      this.mixer.update(delta);
      this.updateIdle(delta);
    }
    this.applyPose(delta);
  }

  public destroy(): void {
    this.mixer.removeEventListener('finished', this.handleFinished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.events.destroy();
  }

  private change(next: THREE.AnimationAction, fadeTime: number): void {
    next.reset().play();
    if (this.active && this.active !== next) {
      this.active.fadeOut(fadeTime);
      next.fadeIn(fadeTime);
    }
    this.active = next;
  }

  private updateIdle(delta: number): void {
    const idle = this.actions.get('idle');
    const { active } = this;
    if (this.current !== 'idle' || !idle || !active) {
      this.idleWait = PlayerAnimation.nextWait();
      return;
    }
    const { fadeTime } = PLAYER.idleAction;
    if (active !== idle) {
      if (!this.canFidget) this.change(idle, PLAYER.crossfadeTime);
      else if (active.time >= active.getClip().duration - fadeTime)
        this.change(idle, fadeTime);
      return;
    }
    if (!this.canFidget) {
      this.idleWait = PlayerAnimation.nextWait();
      return;
    }
    this.idleWait -= delta;
    const isAtLoopStart = idle.time < delta;
    const next = this.idleActions[this.nextIdle];
    if (this.idleWait > 0 || !isAtLoopStart || !next) return;
    this.change(next, fadeTime);
    this.nextIdle = (this.nextIdle + 1) % this.idleActions.length;
    this.idleWait = PlayerAnimation.nextWait();
  }

  private restorePose(): void {
    this.hold.restore();
    this.tired.restore();
    this.sword.restore();
    this.seat.restore();
  }

  private applyPose(delta: number): void {
    this.seat.apply(delta);
    this.sword.apply(delta);
    this.tired.apply(delta);
    this.hold.apply();
  }

  private setActions(
    names: Readonly<Partial<Record<PlayerClip, string>>>,
    clips: readonly THREE.AnimationClip[],
  ): void {
    for (const [name, clipName] of Object.entries(names)) {
      const clip = PlayerAnimation.findClip(clips, clipName);
      if (PlayerAnimation.GROUNDED.includes(name as PlayerClip)) {
        const [takeoff, touchdown] = PlayerAnimation.flattenLift(clip);
        this.takeoffs.set(name as PlayerClip, takeoff);
        this.touchdowns.set(name as PlayerClip, touchdown);
      }
      this.addAction(name as PlayerClip, clip);
    }
  }

  private createIdleActions(
    clips: readonly THREE.AnimationClip[],
  ): THREE.AnimationAction[] {
    return PlayerAnimation.IDLE_ACTIONS.map((name) => {
      const action = this.mixer.clipAction(
        PlayerAnimation.findClip(clips, name),
      );
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
      return action;
    });
  }

  private setStart(): void {
    this.mixer.addEventListener('finished', this.handleFinished);
    this.play('idle');
    this.mixer.update(0);
  }

  private updatePace(delta: number): void {
    const ease = 1 - Math.exp(-PlayerAnimation.PACE_EASE * delta);
    this.pace += (this.targetPace - this.pace) * ease;
    for (const clip of PlayerAnimation.PACED) {
      const action = this.actions.get(clip);
      if (action) action.timeScale = this.pace * this.stride;
    }
  }

  private static nextWait(): number {
    const [least, most] = PLAYER.idleAction.wait;
    return THREE.MathUtils.randFloat(least, most);
  }

  private static findClip(
    clips: readonly THREE.AnimationClip[],
    name: string,
  ): THREE.AnimationClip {
    const clip = clips.find((candidate) => candidate.name === name);
    if (!clip) throw new Error(`Inyo clip "${name}" is missing`);
    return clip;
  }

  private static flattenLift(clip: THREE.AnimationClip): [number, number] {
    const track = clip.tracks.find(
      (candidate) => candidate.name === PlayerAnimation.HIPS_TRACK,
    );
    if (!track) return [0, clip.duration];
    const { values, times } = track;
    const axis = PlayerAnimation.UP_AXIS;
    const rest = values[axis] ?? 0;
    let takeoff = -1;
    let touchdown = -1;
    for (let key = 0; key < times.length; key++) {
      const index = key * 3 + axis;
      const height = values[index] ?? rest;
      const isLifted = height < rest - PlayerAnimation.TAKEOFF_RISE;
      if (takeoff < 0 && isLifted) takeoff = times[key] ?? 0;
      if (takeoff >= 0 && touchdown < 0 && !isLifted) {
        touchdown = times[key] ?? clip.duration;
      }
      values[index] = Math.max(height, rest);
    }
    return [Math.max(takeoff, 0), touchdown < 0 ? clip.duration : touchdown];
  }

  private addAction(name: PlayerClip, clip: THREE.AnimationClip): void {
    const action = this.mixer.clipAction(clip);
    if (PlayerAnimation.ONE_SHOTS.has(name)) {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    this.actions.set(name, action);
    this.clipByAction.set(action, name);
  }

  private readonly handleFinished = (
    event: THREE.AnimationMixerEventMap['finished'],
  ): void => {
    const clip = this.clipByAction.get(event.action);
    if (clip) this.events.emit('finished', clip);
  };
}
