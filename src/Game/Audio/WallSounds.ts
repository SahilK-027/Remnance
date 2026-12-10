import type {
  SoundHandle,
  SoundPlayer,
  SoundPosition,
} from '../../Types/audio';

export default class WallSounds {
  private static readonly REACH = 45; // m, the hum starts inside this
  private static readonly FADE = 1.5; // s

  private readonly sound: SoundPlayer;
  private hum: SoundHandle | null;

  public constructor(sound: SoundPlayer) {
    this.sound = sound;
    this.hum = null;
  }

  public update(nearest: SoundPosition | null, inyo: SoundPosition): void {
    const isNear =
      nearest !== null &&
      (nearest.x - inyo.x) ** 2 + (nearest.z - inyo.z) ** 2 <
        WallSounds.REACH ** 2;
    if (!isNear) {
      this.hum?.stop(WallSounds.FADE);
      this.hum = null;
      return;
    }
    if (this.hum) this.hum.setPosition(nearest);
    else {
      this.hum = this.sound.loop('energy_wall_hum', {
        position: nearest,
        fadeIn: WallSounds.FADE,
      });
    }
  }

  public destroy(): void {
    this.hum?.stop(0);
    this.hum = null;
  }
}
