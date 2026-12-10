import { MUSIC } from '../../Config/audio';
import type { MusicScene, MusicState } from '../../Types/audio';
import type Music from './Music';

export default class MusicDirector {
  private readonly music: Music;
  private dangerTime: number; // s of danger left after the last threat
  private bowTime: number; // s the bow has been out
  private huntTime: number; // s of hunting left after the bow went away
  private sceneTime: number; // s since the last scene change

  public constructor(music: Music) {
    this.music = music;
    this.dangerTime = 0;
    this.bowTime = 0;
    this.huntTime = 0;
    this.sceneTime = 0;
  }

  public update(delta: number, state: MusicState): void {
    this.sceneTime += delta;
    this.dangerTime = state.isThreatened
      ? MUSIC.dangerHold
      : Math.max(0, this.dangerTime - delta);
    this.bowTime = state.isBowOut ? this.bowTime + delta : 0;
    this.huntTime =
      this.bowTime >= MUSIC.huntEnter
        ? MUSIC.huntHold
        : Math.max(0, this.huntTime - delta);
    const isNight =
      state.hour >= MUSIC.nightFrom || state.hour < MUSIC.nightUntil;
    this.music.update(delta, isNight);

    const want = this.pick(state);
    const current = this.music.scene;
    const shrine = state.shrine ?? 0;
    if (
      want === current &&
      (want !== 'shrine' || shrine === this.music.shrineRegion)
    )
      return;
    if (!this.mayChange(current, want)) return;
    this.music.setScene(want, shrine);
    this.sceneTime = 0;
  }

  private pick(state: MusicState): MusicScene | null {
    switch (state.stage) {
      case 'loading':
      case 'intro':
        return null;
      case 'title':
        return 'title';
      case 'credits':
        return 'credits';
      case 'play':
        if (state.shrine !== null) return 'shrine';
        if (this.dangerTime > 0) return 'danger';
        if (this.huntTime > 0) return 'hunting';
        return 'world';
    }
  }

  private mayChange(
    current: MusicScene | null,
    want: MusicScene | null,
  ): boolean {
    if (current === null || current === 'title' || current === 'credits')
      return true;
    if (want !== 'world' && want !== 'hunting') return true;
    if (current === 'hunting' && want === 'world') return true;
    return this.sceneTime >= MUSIC.minScene;
  }
}
