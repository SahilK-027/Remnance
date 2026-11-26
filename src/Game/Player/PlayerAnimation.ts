import * as THREE from 'three';
import { PLAYER } from '../../Config/player';
import type { PlayerClip } from '../../Types/player';

export default class PlayerAnimation {
  private static readonly CLIP_NAMES = {
    idle: 'idle',
    run: 'run',
    sprint: 'sprint',
  } as const satisfies Record<PlayerClip, string>; // game name to clip name in the GLB

  private readonly mixer: THREE.AnimationMixer;
  private readonly actions: Map<PlayerClip, THREE.AnimationAction>;
  private current: PlayerClip | null;

  public constructor(
    model: THREE.Object3D,
    clips: readonly THREE.AnimationClip[],
  ) {
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = new Map();
    this.current = null;

    for (const [name, clipName] of Object.entries(PlayerAnimation.CLIP_NAMES)) {
      const clip = THREE.AnimationClip.findByName(
        clips as THREE.AnimationClip[],
        clipName,
      );
      if (!clip) throw new Error(`Inyo clip "${clipName}" is missing`);
      this.actions.set(name as PlayerClip, this.mixer.clipAction(clip));
    }
    this.play('idle');
    this.mixer.update(0);
  }

  public play(name: PlayerClip): void {
    if (name === this.current) return;
    const next = this.actions.get(name);
    if (!next) return;

    next.reset().play();
    if (this.current) {
      this.actions.get(this.current)?.fadeOut(PLAYER.crossfadeTime);
      next.fadeIn(PLAYER.crossfadeTime);
    }
    this.current = name;
  }

  public update(delta: number): void {
    this.mixer.update(delta);
  }

  public destroy(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
  }
}
