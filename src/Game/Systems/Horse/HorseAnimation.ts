import * as THREE from 'three';
import { HORSE } from '../../../Config/horse';
import type { HorseClip, HorseGait, HorseTrick } from '../../../Types/horse';
import { rollRange } from '../../Utils/random';

export default class HorseAnimation {
  private static readonly CLIP_NAMES = {
    idle: 'Idle',
    lookAround: 'LookAround',
    graze: 'Graze',
    walk: 'Walk',
    trot: 'Trot',
    gallop: 'Gallop',
    swim: 'Swim',
    rear: 'Rear',
    jump: 'GallopJump',
  } as const satisfies Record<HorseClip, string>;

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<HorseClip, THREE.AnimationAction>;
  private breakIn: number; // s until the next look or graze
  private restTime: number; // s standing, runs on through idle breaks

  public current: HorseClip;

  public constructor(model: THREE.Object3D, clips: THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.breakIn = rollRange(HORSE.idlePause);
    this.restTime = 0;
    this.current = 'idle';
    this.setActions(clips);
    this.setStart();
  }

  public get isResting(): boolean {
    return (
      this.current === 'idle' ||
      this.current === 'lookAround' ||
      this.current === 'graze'
    );
  }

  public get trick(): HorseTrick | null {
    const { current } = this;
    return current === 'rear' || current === 'jump' ? current : null;
  }

  public get isTrickDone(): boolean {
    const { trick } = this;
    const action = trick && this.actions.get(trick);
    return (
      !action ||
      action.time >= action.getClip().duration - HORSE.tricks[trick].fade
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

  public rest(delta: number, isAlone: boolean): void {
    const pause = isAlone ? HORSE.roam.idlePause : HORSE.idlePause;
    if (!this.isResting) {
      this.play('idle');
      this.breakIn = rollRange(pause);
    }
    this.restTime += delta;
    if (this.current === 'idle') {
      this.breakIn -= delta;
      if (this.breakIn > 0) return;
      const grazes = isAlone && Math.random() < HORSE.roam.grazeChance;
      this.play(grazes ? 'graze' : 'lookAround');
      return;
    }
    const action = this.actions.get(this.current);
    const isDone =
      !action || action.time >= action.getClip().duration - HORSE.fade;
    if (!isDone && (this.current !== 'graze' || isAlone)) return;
    this.play('idle');
    this.breakIn = rollRange(pause);
  }

  public move(gait: HorseGait, speed: number): void {
    const { stride, minRate, maxRate } = HORSE.gaits[gait];
    if (this.current !== gait) {
      const { trick } = this;
      const phase = trick ? HORSE.tricks[trick].exitPhase : this.phase;
      this.play(gait, this.isResting ? 0 : phase);
    }
    const action = this.actions.get(gait);
    if (!action) return;
    action.timeScale = THREE.MathUtils.clamp(speed / stride, minRate, maxRate);
  }

  public perform(trick: HorseTrick): void {
    this.play(trick);
  }

  public update(delta: number): void {
    this.mixer.update(delta);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }

  private setActions(clips: THREE.AnimationClip[]): void {
    for (const [name, clipName] of Object.entries(HorseAnimation.CLIP_NAMES)) {
      const clip = THREE.AnimationClip.findByName(clips, clipName);
      if (!clip) throw new Error(`Horse clip "${clipName}" is missing`);
      this.actions.set(name as HorseClip, this.mixer.clipAction(clip));
    }
    for (const trick of ['rear', 'jump'] as const) {
      const action = this.actions.get(trick);
      if (!action) continue;
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
  }

  private setStart(): void {
    this.actions.get('idle')?.play();
    this.mixer.update(0);
  }

  private play(name: HorseClip, phase = 0): void {
    const next = this.actions.get(name);
    if (!next || name === this.current) return;
    const trick = name === 'rear' || name === 'jump' ? name : this.trick;
    const fade = trick ? HORSE.tricks[trick].fade : HORSE.fade;
    this.actions.get(this.current)?.fadeOut(fade);
    next.reset().play().fadeIn(fade);
    next.time = phase * next.getClip().duration;
    this.current = name;
  }
}
