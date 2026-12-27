import * as THREE from 'three';
import type {
  MountAttack,
  MountBreak,
  MountBreakConfig,
  MountClip,
  MountConfig,
  MountGait,
  MountTrick,
  MountTrickConfig,
} from '../../../Types/mount';
import { rollRange } from '../../Utils/random';

export default class MountAnimation {
  private static readonly BREAKS: ReadonlySet<MountClip> = new Set([
    'lookAround',
    'graze',
    'sit',
  ]);
  private static readonly ONCE = [
    'rear',
    'jump',
    'attackStand',
    'attackTrot',
    'attackGallop',
  ] as const;

  private readonly config: MountConfig;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<MountClip, THREE.AnimationAction>;
  private breakIn: number;
  private restTime: number;

  public current: MountClip;

  public constructor(
    config: MountConfig,
    model: THREE.Object3D,
    clips: THREE.AnimationClip[],
  ) {
    this.config = config;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.breakIn = rollRange(this.config.idlePause);
    this.restTime = 0;
    this.current = 'idle';
    this.setActions(clips);
    this.setStart();
  }

  public get isResting(): boolean {
    return this.current === 'idle' || MountAnimation.BREAKS.has(this.current);
  }

  public get isOnceDone(): boolean {
    const { current } = this;
    const action = this.onceOf(current) && this.actions.get(current);
    return (
      !action || action.time >= action.getClip().duration - this.fadeOf(current)
    );
  }

  public get phase(): number {
    const action = this.actions.get(this.current);
    if (!action) return 0;
    const { duration } = action.getClip();
    return (action.time % duration) / duration;
  }

  public get restSeconds(): number {
    return this.restTime;
  }

  public get isSitting(): boolean {
    return this.current === 'sit';
  }

  public rest(delta: number, isAlone: boolean, isWaiting: boolean): void {
    const { config } = this;
    const pause = isAlone ? config.roam.idlePause : config.idlePause;
    const breaks = isAlone ? config.breaks.alone : config.breaks.ridden;
    if (!this.isResting) {
      this.play('idle');
      this.breakIn = rollRange(pause);
    }
    if (this.current === 'idle') {
      this.breakIn -= delta;
      if (this.breakIn > 0) return;
      const next = MountAnimation.roll(breaks);
      if (next) this.play(next);
      return;
    }
    const action = this.actions.get(this.current);
    const isDone =
      !action || action.time >= action.getClip().duration - config.breakFade;
    const isAllowed = breaks.some(({ clip }) => clip === this.current);
    const isStaying = isWaiting && this.isSitting;
    if ((!isDone || isStaying) && isAllowed) return;
    this.play('idle');
    this.breakIn = rollRange(pause);
  }

  public move(gait: MountGait, speed: number): void {
    const { stride, minRate, maxRate } = this.config.gaits[gait];
    if (this.current !== gait) {
      const phase = this.onceOf(this.current)?.exitPhase ?? this.phase;
      this.play(
        gait,
        this.isResting || this.current === 'knockDown' ? 0 : phase,
      );
    }
    const action = this.actions.get(gait);
    if (!action) return;
    action.timeScale = THREE.MathUtils.clamp(speed / stride, minRate, maxRate);
  }

  public exitPhase(once: MountTrick | MountAttack): number {
    return this.onceOf(once)?.exitPhase ?? 0;
  }

  public perform(once: MountTrick | MountAttack): void {
    this.play(once);
  }

  public knockDown(): void {
    this.play('knockDown');
  }

  public update(delta: number): void {
    this.restTime += delta;
    this.mixer.update(delta);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }

  private setActions(clips: THREE.AnimationClip[]): void {
    const { name: mount, clips: names } = this.config;
    for (const [name, clipName] of Object.entries(names)) {
      const clip = THREE.AnimationClip.findByName(clips, clipName);
      if (!clip) throw new Error(`${mount} has no clip "${clipName}"`);
      this.actions.set(name as MountClip, this.mixer.clipAction(clip));
    }
    for (const name of MountAnimation.ONCE) {
      const action = this.actions.get(name);
      if (!action) continue;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    for (const [name, { rate }] of Object.entries(
      this.config.combat?.attacks ?? {},
    ))
      this.actions.get(name as MountAttack)?.setEffectiveTimeScale(rate);
  }

  private setStart(): void {
    this.actions.get('idle')?.play();
    this.mixer.update(0);
  }

  private play(name: MountClip, phase = 0): void {
    const next = this.actions.get(name);
    if (!next || name === this.current) return;
    const once = this.onceOf(name) ?? this.onceOf(this.current);
    const fade =
      once && name !== 'knockDown'
        ? once.fade
        : Math.max(this.fadeOf(name), this.fadeOf(this.current));
    this.actions.get(this.current)?.fadeOut(fade);
    next.reset().play().fadeIn(fade);
    next.time = phase * next.getClip().duration;
    this.current = name;
  }

  private fadeOf(name: MountClip): number {
    const { breakFade, combat, fade } = this.config;
    const once = this.onceOf(name);
    if (once) return once.fade;
    if (name === 'knockDown') return combat?.knockDown.fade ?? fade;
    return MountAnimation.BREAKS.has(name) ? breakFade : fade;
  }

  private onceOf(name: MountClip): MountTrickConfig | null {
    const { combat, tricks } = this.config;
    if (name === 'rear' || name === 'jump') return tricks?.[name] ?? null;
    const isAttack =
      name === 'attackStand' ||
      name === 'attackTrot' ||
      name === 'attackGallop';
    return isAttack ? (combat?.attacks[name] ?? null) : null;
  }

  private static roll(breaks: readonly MountBreakConfig[]): MountBreak | null {
    let left = Math.random();
    for (const { clip, share } of breaks) {
      left -= share;
      if (left < 0) return clip;
    }
    return null;
  }
}
