import type { PauseEvents, PauseReason } from '../../Types/pause';
import EventEmitter from './EventEmitter';

export default class Pause {
  private readonly reasons: Set<PauseReason>;
  private pauseOnBlurEnabled: boolean;

  public readonly events: EventEmitter<PauseEvents>;

  public constructor() {
    this.reasons = new Set();
    this.pauseOnBlurEnabled = true;
    this.events = new EventEmitter();

    this.setListeners();
  }

  public get isPaused(): boolean {
    return this.reasons.size > 0;
  }

  public get pauseOnBlur(): boolean {
    return this.pauseOnBlurEnabled;
  }

  public has(reason: PauseReason): boolean {
    return this.reasons.has(reason);
  }

  public setPauseOnBlur(enabled: boolean): void {
    this.pauseOnBlurEnabled = enabled;
    if (!enabled) this.remove('blur');
  }

  public add(reason: PauseReason): void {
    if (this.reasons.has(reason)) return;
    const wasPaused = this.isPaused;
    this.reasons.add(reason);
    this.events.emit('changed');
    if (!wasPaused) this.events.emit('paused');
  }

  public remove(reason: PauseReason): void {
    if (!this.reasons.delete(reason)) return;
    this.events.emit('changed');
    if (!this.isPaused) this.events.emit('resumed');
  }

  public destroy(): void {
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('focus', this.handleFocus);
    this.events.destroy();
  }

  private setListeners(): void {
    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('focus', this.handleFocus);
  }

  private readonly handleVisibility = (): void => {
    if (document.hidden) this.add('hidden');
    else this.remove('hidden');
  };

  private readonly handleBlur = (): void => {
    if (this.pauseOnBlurEnabled) this.add('blur');
  };

  private readonly handleFocus = (): void => {
    this.remove('blur');
  };
}
