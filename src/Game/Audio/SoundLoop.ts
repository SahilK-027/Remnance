import type {
  SoundHandle,
  SoundName,
  SoundOptions,
  SoundPosition,
  SoundSettings,
  SoundVoice,
} from '../../Types/audio';
import type SoundEngine from './SoundEngine';

export default class SoundLoop implements SoundHandle {
  private readonly engine: SoundEngine;
  private voice: SoundVoice | null;
  private stopped: boolean;

  public readonly name: SoundName;
  public readonly settings: SoundSettings;
  public position: SoundPosition | null;
  public volume: number;

  public constructor(
    engine: SoundEngine,
    name: SoundName,
    settings: SoundSettings,
    options: SoundOptions,
  ) {
    this.engine = engine;
    this.name = name;
    this.settings = settings;
    this.voice = null;
    this.stopped = false;
    this.position = options.position ?? null;
    this.volume = options.volume ?? 1;
  }

  public get isStopped(): boolean {
    return this.stopped;
  }

  public attach(voice: SoundVoice | null): void {
    this.voice = voice;
  }

  public setPosition(position: SoundPosition): void {
    this.position = position;
    if (this.voice) this.engine.place(this.voice, position);
  }

  public setVolume(volume: number, ramp: number): void {
    this.volume = volume;
    if (this.voice) this.engine.setVoiceVolume(this.voice, volume, ramp);
  }

  public setPitch(pitch: number, ramp: number): void {
    if (this.voice) this.engine.setVoicePitch(this.voice, pitch, ramp);
  }

  public stop(fade: number): void {
    this.stopped = true;
    if (this.voice) this.engine.kill(this.voice, fade);
    this.voice = null;
  }
}
