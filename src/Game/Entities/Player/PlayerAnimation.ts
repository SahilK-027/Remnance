import * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { PlayerAnimationEvents, PlayerClip } from '../../../Types/player';
import EventEmitter from '../../Core/EventEmitter';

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
  } as const satisfies Record<PlayerClip, string>;
  private static readonly ONE_SHOTS: ReadonlySet<PlayerClip> = new Set([
    'jumpInPlace',
    'jumpMoving',
    'arrowDraw',
    'arrowRecoil',
  ]);
  private static readonly PACED: readonly PlayerClip[] = ['run', 'swim']; // clips that slow with ground speed while exhausted
  private static readonly PACE_EASE = 3; // 1/s, how fast stride pace follows its target

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<PlayerClip, THREE.AnimationAction>;
  private readonly clipByAction: Map<THREE.AnimationAction, PlayerClip>;
  private pace: number; // playback rate of paced clips, 1 is normal
  private targetPace: number;
  public readonly events: EventEmitter<PlayerAnimationEvents>;
  public current: PlayerClip | null;
  public isFrozen: boolean; // debug: the mixer holds the pose so it can be scrubbed

  public constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.clipByAction = new Map();
    this.events = new EventEmitter();
    this.current = null;
    this.isFrozen = false;
    this.pace = 1;
    this.targetPace = 1;

    for (const [name, clipName] of Object.entries(PlayerAnimation.CLIP_NAMES)) {
      const clip = THREE.AnimationClip.findByName(clips, clipName);
      if (!clip) throw new Error(`Inyo clip "${clipName}" is missing`);
      this.addAction(name as PlayerClip, clip);
    }
    this.mixer.addEventListener('finished', this.handleFinished);
    this.play('idle');
    this.mixer.update(0);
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

    next.reset().play();
    if (this.current && this.current !== name) {
      this.actions.get(this.current)?.fadeOut(fadeTime);
      next.fadeIn(fadeTime);
    }
    this.current = name;
  }

  public scrub(phase: number): void {
    const action = this.current ? this.actions.get(this.current) : undefined;
    if (!action) return;
    action.time =
      THREE.MathUtils.clamp(phase, 0, 1) * action.getClip().duration;
    this.mixer.update(0);
  }

  public update(delta: number): void {
    this.updatePace(delta);
    if (!this.isFrozen) this.mixer.update(delta);
  }

  public destroy(): void {
    this.mixer.removeEventListener('finished', this.handleFinished);
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.events.destroy();
  }

  private updatePace(delta: number): void {
    const ease = 1 - Math.exp(-PlayerAnimation.PACE_EASE * delta);
    this.pace += (this.targetPace - this.pace) * ease;
    for (const clip of PlayerAnimation.PACED) {
      const action = this.actions.get(clip);
      if (action) action.timeScale = this.pace;
    }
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
