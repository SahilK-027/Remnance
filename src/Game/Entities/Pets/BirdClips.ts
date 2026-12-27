import * as THREE from 'three';
import type { BirdClip } from '../../../Types/pets';

export default class BirdClips {
  private static readonly UNSEEN = 1e-3;
  private static readonly FADE_BEFORE_END = 0.3;

  private readonly model: THREE.Object3D;
  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: ReadonlyMap<string, THREE.AnimationAction>;
  private readonly ease: number;
  private single: THREE.AnimationAction | null; // null while only loops play
  private singleEase: number;

  public constructor(
    model: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
    ease: number,
    first: string,
  ) {
    this.model = model;
    this.ease = ease;
    this.single = null;
    this.singleEase = ease;
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map(
      clips.map((clip) => [clip.name, this.mixer.clipAction(clip)]),
    );
    for (const [name, action] of this.actions)
      action.setEffectiveWeight(name === first ? 1 : 0).play();
  }

  public get isPlayingOnce(): boolean {
    return this.single !== null;
  }

  public playOnce(name: string, from: number, ease: number): void {
    const action = this.actions.get(name);
    if (!action) return;
    action.reset().setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
    action.setEffectiveTimeScale(1);
    action.time = from;
    this.single = action;
    this.singleEase = ease;
  }

  public update(delta: number, { name, speed, from }: BirdClip): void {
    const loop = this.actions.get(name);
    if (loop && from !== undefined && loop.weight === 0) loop.time = from;
    loop?.setEffectiveTimeScale(speed);
    const wanted = this.single ?? loop;
    const ease = this.single ? this.singleEase : this.ease;
    for (const action of this.actions.values()) {
      const weight = THREE.MathUtils.damp(
        action.weight,
        action === wanted ? 1 : 0,
        ease,
        delta,
      );
      action.setEffectiveWeight(weight < BirdClips.UNSEEN ? 0 : weight);
    }
    this.mixer.update(delta);
    const single = this.single;
    if (
      single &&
      single.time >= single.getClip().duration - BirdClips.FADE_BEFORE_END
    )
      this.single = null;
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.model);
  }
}
