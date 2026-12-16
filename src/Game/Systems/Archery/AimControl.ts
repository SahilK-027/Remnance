import type Input from '../../Core/Input';
import type Pointer from '../../Core/Pointer';
import type Archery from './Archery';

export default class AimControl {
  private readonly input: Input;
  private readonly pointer: Pointer;
  private readonly archery: Archery;
  private isCancelled: boolean; // a draw was dropped; waits for the aim input to let go
  private wasAiming: boolean;
  private wasLocked: boolean; // the pointer was locked for aiming last frame
  private isMouseAim: boolean; // the draw began on the right button, so a left click shoots

  public tookEscape: boolean; // Esc cancelled a draw this frame, so it opens no menu

  public constructor(input: Input, pointer: Pointer, archery: Archery) {
    this.input = input;
    this.pointer = pointer;
    this.archery = archery;
    this.isCancelled = false;
    this.wasAiming = false;
    this.wasLocked = false;
    this.isMouseAim = false;
    this.tookEscape = false;
  }

  public get isAimHeld(): boolean {
    return (
      this.input.isHeld('aim') ||
      (this.archery.isActive && this.pointer.isHeld('right'))
    );
  }

  public get isMouseAiming(): boolean {
    return this.archery.isAiming && this.isMouseAim;
  }

  public cancel(): boolean {
    const wasAiming = this.archery.isAiming;
    if (wasAiming) {
      this.archery.cancelAim();
      this.isCancelled = true;
    }
    this.lockFor(false);
    return wasAiming;
  }

  public update(): void {
    const archery = this.archery;
    const held = this.isAimHeld;
    if (!held) this.isCancelled = false;

    const lostLock = this.wasLocked && !this.pointer.isLocked;
    this.tookEscape =
      archery.isAiming && (lostLock || this.input.wasPressed('menu'));
    if (this.tookEscape) this.cancel();

    if (!archery.isAiming) {
      this.isMouseAim =
        !this.input.isHeld('aim') && this.pointer.isHeld('right');
    }
    if (this.isCancelled) {
      this.lockFor(archery.isAiming);
      return;
    }
    if (this.isMouseAiming) {
      if (this.pointer.wasPressed('left')) archery.release();
      if (!held) archery.lower();
    } else {
      archery.setAimHeld(held);
    }
    this.lockFor(archery.isAiming);
  }

  public destroy(): void {
    this.pointer.unlock();
  }

  private lockFor(isAiming: boolean): void {
    if (isAiming && !this.wasAiming) this.pointer.lock();
    if (!isAiming && this.wasAiming) this.pointer.unlock();
    this.wasAiming = isAiming;
    this.wasLocked = isAiming && this.pointer.isLocked;
  }
}
