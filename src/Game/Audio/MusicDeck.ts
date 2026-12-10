export default class MusicDeck {
  private static readonly SETTLE = 5; // time constants before a fade counts as done

  private readonly context: AudioContext;
  private readonly element: HTMLAudioElement;
  private readonly source: MediaElementAudioSourceNode;
  private readonly gain: GainNode;
  private target: number; // gain the deck is fading toward
  private settleAt: number; // context time the current fade is done
  private wasPlaying: boolean; // playing when the game went away

  public constructor(context: AudioContext, output: AudioNode) {
    this.context = context;
    this.element = new Audio();
    this.element.preload = 'auto';
    this.source = context.createMediaElementSource(this.element);
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.source.connect(this.gain);
    this.gain.connect(output);
    this.target = 0;
    this.settleAt = 0;
    this.wasPlaying = false;
  }

  public get hasEnded(): boolean {
    return this.target > 0 && this.element.ended;
  }

  public play(url: string, isLoop: boolean, gain: number, fade: number): void {
    if (!this.element.src.endsWith(url)) this.element.src = url;
    this.element.currentTime = 0;
    this.element.loop = isLoop;
    this.gain.gain.cancelScheduledValues(this.context.currentTime);
    this.gain.gain.value = 0;
    this.fadeTo(gain, fade);
    this.element.play().catch(console.error);
  }

  public fadeTo(gain: number, fade: number): void {
    const now = this.context.currentTime;
    const constant = Math.max(fade, 0.01) / MusicDeck.SETTLE;
    this.target = gain;
    this.settleAt = now + fade;
    this.gain.gain.setTargetAtTime(gain, now, constant);
  }

  public setAway(away: boolean): void {
    if (away) {
      this.wasPlaying = !this.element.paused;
      this.element.pause();
      return;
    }
    if (this.wasPlaying) this.element.play().catch(console.error);
    this.wasPlaying = false;
  }

  public update(): void {
    if (this.target > 0 || this.element.paused) return;
    if (this.context.currentTime >= this.settleAt) this.element.pause();
  }

  public destroy(): void {
    this.element.pause();
    this.element.removeAttribute('src');
    this.element.load();
    this.source.disconnect();
    this.gain.disconnect();
  }
}
