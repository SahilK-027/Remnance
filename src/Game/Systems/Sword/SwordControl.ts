import type { SwordControlEvents } from '../../../Types/sword';
import EventEmitter from '../../Core/EventEmitter';
import type Pointer from '../../Core/Pointer';

export default class SwordControl {
  private static readonly RETRY = 500; // ms, browsers refuse a new lock right after Esc
  private static readonly ESCAPE_WINDOW = 300; // ms the key press may arrive after the lock it ended

  private readonly pointer: Pointer;
  private readonly isWanted: () => boolean; // a hand weapon is out and nothing covers the game
  private wasWanted: boolean;
  private isClickHeld: boolean;
  private isUnlocking: boolean; // the game let the pointer go, not the player
  private triedAt: number; // ms
  private escapedAt: number; // ms

  public readonly events: EventEmitter<SwordControlEvents>;

  public constructor(pointer: Pointer, isWanted: () => boolean) {
    this.pointer = pointer;
    this.isWanted = isWanted;
    this.wasWanted = false;
    this.isClickHeld = false;
    this.isUnlocking = false;
    this.triedAt = -Infinity;
    this.escapedAt = -Infinity;
    this.events = new EventEmitter();
    document.addEventListener('pointerlockchange', this.onLockChange);
  }

  public get wasClicked(): boolean {
    return this.isActive && this.pointer.wasPressed('left');
  }

  public get isHeld(): boolean {
    return this.isClickHeld && this.isActive && this.pointer.isHeld('left');
  }

  public get tookEscape(): boolean {
    return performance.now() - this.escapedAt < SwordControl.ESCAPE_WINDOW;
  }

  public update(): void {
    const isWanted = this.isWanted();
    if (isWanted) this.tryLock();
    else if (this.wasWanted) this.unlock();
    this.wasWanted = isWanted;
    this.isClickHeld = this.wasClicked || this.isHeld;
  }

  public destroy(): void {
    document.removeEventListener('pointerlockchange', this.onLockChange);
    this.unlock();
    this.events.destroy();
  }

  private static get hasGesture(): boolean {
    return (
      !('userActivation' in navigator) || navigator.userActivation.isActive
    );
  }

  private get isActive(): boolean {
    return this.pointer.isLocked && this.isWanted();
  }

  private tryLock(): void {
    const now = performance.now();
    if (this.pointer.isLocked || !SwordControl.hasGesture) return;
    if (now - this.triedAt < SwordControl.RETRY) return;
    this.triedAt = now;
    this.pointer.lock();
  }

  private unlock(): void {
    if (!this.pointer.isLocked) return;
    this.isUnlocking = true;
    this.pointer.unlock();
  }

  private readonly onLockChange = (): void => {
    if (this.pointer.isLocked) {
      const isLate = performance.now() - this.triedAt < SwordControl.RETRY;
      if (isLate && !this.isWanted()) this.unlock();
      return;
    }
    const isOurs = this.isUnlocking;
    this.isUnlocking = false;
    if (isOurs || !this.isWanted() || !document.hasFocus()) return;
    this.escapedAt = performance.now();
    this.events.emit('escaped');
  };
}
