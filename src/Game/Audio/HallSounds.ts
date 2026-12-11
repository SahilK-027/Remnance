import { HALL_SOUNDS } from '../../Config/audio';
import type {
  HallBed,
  SoundHandle,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';

interface PlayingBed {
  readonly bed: HallBed;
  readonly handle: SoundHandle;
}

export default class HallSounds {
  private readonly sound: SoundPlayer;
  private readonly playing: PlayingBed[];
  private region: number | null;

  public constructor(sound: SoundPlayer) {
    this.sound = sound;
    this.playing = [];
    this.region = null;
  }

  public update(region: number | null, hazard: SoundPosition | null): void {
    if (region !== this.region) this.start(region, hazard);
    if (!hazard) return;
    for (const { bed, handle } of this.playing)
      if (bed.isAtHazard) handle.setPosition(hazard);
  }

  public destroy(): void {
    this.start(null, null);
  }

  private start(region: number | null, hazard: SoundPosition | null): void {
    this.region = region;
    for (const { handle } of this.playing) handle.stop(HALL_SOUNDS.fadeOut);
    this.playing.length = 0;
    if (region === null) return;
    for (const bed of HALL_SOUNDS.beds[region] ?? []) {
      const position = bed.isAtHazard ? (hazard ?? undefined) : undefined;
      this.playing.push({
        bed,
        handle: this.sound.loop(bed.name, {
          volume: bed.volume,
          fadeIn: HALL_SOUNDS.fadeIn,
          position,
        }),
      });
    }
  }
}
