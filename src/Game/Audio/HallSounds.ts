import { HALL_SOUNDS } from '../../Config/audio';
import type { SoundHandle, SoundPlayer } from '../../Types/audio';

export default class HallSounds {
  private readonly sound: SoundPlayer;
  private readonly playing: SoundHandle[];
  private region: number | null;

  public constructor(sound: SoundPlayer) {
    this.sound = sound;
    this.playing = [];
    this.region = null;
  }

  public update(region: number | null): void {
    if (region === this.region) return;
    this.region = region;
    for (const loop of this.playing) loop.stop(HALL_SOUNDS.fadeOut);
    this.playing.length = 0;
    if (region === null) return;
    for (const bed of HALL_SOUNDS.beds[region] ?? []) {
      this.playing.push(
        this.sound.loop(bed.name, {
          volume: bed.volume,
          fadeIn: HALL_SOUNDS.fadeIn,
        }),
      );
    }
  }

  public destroy(): void {
    this.update(null);
  }
}
