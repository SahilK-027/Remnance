import { MIXER } from '../../Config/audio';
import type { SoundBus } from '../../Types/audio';
import type { AudioSave, VolumeName } from '../../Types/systemMenu';

export default class Mixer {
  private static readonly SETTLE = 5; // time constants before a ramp counts as done

  private readonly master: GainNode;
  private readonly music: GainNode;
  private readonly ambient: GainNode;
  private readonly effects: GainNode;
  private readonly menuDuck: GainNode;
  private readonly menuFilter: BiquadFilterNode;
  private settings: AudioSave;
  private away: boolean;
  private menuOpen: boolean;
  private worldMuted: boolean; // world ambience and effects silenced for title, intro and credits
  private unlocked: boolean; // the begin press let the context start
  private suspendIn: number; // s until the faded-out context suspends, -1 when not waiting

  public readonly context: AudioContext;

  public constructor(settings: AudioSave) {
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.music = this.context.createGain();
    this.ambient = this.context.createGain();
    this.effects = this.context.createGain();
    this.menuDuck = this.context.createGain();
    this.menuFilter = this.context.createBiquadFilter();
    this.settings = settings;
    this.away = false;
    this.menuOpen = false;
    this.worldMuted = false;
    this.unlocked = false;
    this.suspendIn = -1;
    this.setGraph();
    this.applyLevels(0);
  }

  public get musicInput(): AudioNode {
    return this.menuDuck;
  }

  public get masterInput(): AudioNode {
    return this.master;
  }

  public get busInputs(): Readonly<Record<SoundBus, AudioNode>> {
    return { effects: this.effects, ambient: this.ambient };
  }

  public get isAway(): boolean {
    return this.away;
  }

  public set audio(settings: AudioSave) {
    this.settings = settings;
    this.applyLevels(MIXER.ramp);
  }

  public set isMenuOpen(open: boolean) {
    if (open === this.menuOpen) return;
    this.menuOpen = open;
    const now = this.context.currentTime;
    this.menuDuck.gain.setTargetAtTime(
      open ? MIXER.menuLevel : 1,
      now,
      MIXER.menuRamp,
    );
    this.menuFilter.frequency.setTargetAtTime(
      open ? MIXER.menuLowpass : MIXER.openLowpass,
      now,
      MIXER.menuRamp,
    );
  }

  public set isWorldMuted(muted: boolean) {
    if (muted === this.worldMuted) return;
    this.worldMuted = muted;
    this.applyLevels(MIXER.worldFade);
  }

  public unlock(): void {
    this.unlocked = true;
    if (this.away) return;
    this.context.resume().catch(console.error);
  }

  public setAway(away: boolean, isHidden: boolean): void {
    if (away === this.away) return;
    this.away = away;
    const now = this.context.currentTime;
    if (away) {
      this.master.gain.setTargetAtTime(0, now, MIXER.awayFade);
      if (isHidden) this.context.suspend().catch(console.error);
      else this.suspendIn = MIXER.awayFade * Mixer.SETTLE;
      return;
    }
    this.suspendIn = -1;
    if (this.unlocked) this.context.resume().catch(console.error);
    this.applyLevels(MIXER.awayFade);
  }

  public update(delta: number): void {
    if (this.suspendIn < 0) return;
    this.suspendIn -= delta;
    if (this.suspendIn > 0) return;
    this.suspendIn = -1;
    this.context.suspend().catch(console.error);
  }

  public destroy(): void {
    this.context.close().catch(console.error);
  }

  private setGraph(): void {
    const { context } = this;
    this.menuFilter.type = 'lowpass';
    this.menuFilter.frequency.value = MIXER.openLowpass;
    this.menuDuck.connect(this.menuFilter);
    this.menuFilter.connect(this.music);
    this.music.connect(this.master);
    this.ambient.connect(this.master);
    this.effects.connect(this.master);
    this.master.connect(context.destination);
  }

  private applyLevels(ramp: number): void {
    const now = this.context.currentTime;
    const set = (node: GainNode, value: number): void => {
      if (ramp > 0) node.gain.setTargetAtTime(value, now, ramp);
      else node.gain.value = value;
    };
    set(
      this.master,
      this.away || this.settings.isMuted ? 0 : this.level('master'),
    );
    set(this.music, this.level('music') * MIXER.musicLevel);
    const world = this.worldMuted ? 0 : 1;
    set(this.ambient, world * this.level('ambient') * MIXER.ambientLevel);
    set(this.effects, world * this.level('effects') * MIXER.effectsLevel);
  }

  private level(name: VolumeName): number {
    return this.settings.volumes[name] ** MIXER.taper;
  }
}
