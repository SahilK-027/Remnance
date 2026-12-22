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
  private isMouseAim: boolean; // the draw began on the right button
  private isKeyAim: boolean; // Q toggled aiming on; Space shoots until Q toggles it off

  public tookEscape: boolean; // Esc cancelled a draw this frame, so it opens no menu

  public constructor(input: Input, pointer: Pointer, archery: Archery) {
    this.input = input;
    this.pointer = pointer;
    this.archery = archery;
    this.isCancelled = false;
    this.wasAiming = false;
    this.wasLocked = false;
    this.isMouseAim = false;
    this.isKeyAim = false;
    this.tookEscape = false;
  }

  public get isAimHeld(): boolean {
    return (
      this.isKeyAim || (this.archery.isActive && this.pointer.isHeld('right'))
    );
  }

  public get isMouseAiming(): boolean {
    return this.archery.isAiming && this.isMouseAim;
  }

  public cancel(): boolean {
    const wasAiming = this.archery.isAiming;
    if (wasAiming) {
      this.archery.cancelAim();
      this.isCancelled = !this.isKeyAim;
    }
    this.isKeyAim = false;
    this.lockFor(false);
    return wasAiming;
  }

  public update(): void {
    const archery = this.archery;
    if (!archery.isActive) this.isKeyAim = false;
    else if (this.input.wasPressed('aim')) this.isKeyAim = !this.isKeyAim;
    const held = this.isAimHeld;
    if (!held) this.isCancelled = false;

    const lostLock = this.wasLocked && !this.pointer.isLocked;
    this.tookEscape =
      archery.isAiming && (lostLock || this.input.wasPressed('menu'));
    if (this.tookEscape) this.cancel();

    if (!archery.isAiming) {
      this.isMouseAim = !this.isKeyAim && this.pointer.isHeld('right');
    }
    if (this.isCancelled) {
      this.lockFor(archery.isAiming);
      return;
    }
    if (archery.isAiming) {
      if (
        this.pointer.wasPressed('left') ||
        (this.isKeyAim && this.input.wasPressed('jump'))
      )
        archery.release();
      if (held) archery.setAimHeld(true);
      else archery.lower();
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
