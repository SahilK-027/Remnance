import type { PointerButton } from '../../Types/input';

export default class Pointer {
  private static readonly BUTTON_BITS = { left: 1, right: 2, middle: 4 }; // bits of PointerEvent.buttons
  private static readonly WHEEL_MODE_SCALE = [1, 16, 100]; // px per deltaMode unit
  private static readonly PINCH_SCALE = 10; // trackpad pinch is ctrl+wheel
  private static readonly CLICK_SLOP = 6; // px a press may travel and still count as a click

  private readonly element: HTMLElement;
  private buttons: number; // buttons held now, as bits
  private lastX: number; // px
  private lastY: number; // px
  private dragXValue: number; // px dragged since the last drawn frame
  private dragYValue: number; // px dragged since the last drawn frame
  private wheelValue: number; // px scrolled since the last drawn frame
  private clicked: number; // mouse buttons pressed and let go without dragging since the last drawn frame, as bits
  private pressed: number; // buttons pressed down since the last drawn frame, as bits
  private pressTravel: number; // px moved since the last press

  public constructor(element: HTMLElement) {
    this.element = element;
    this.buttons = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.dragXValue = 0;
    this.dragYValue = 0;
    this.wheelValue = 0;
    this.clicked = 0;
    this.pressed = 0;
    this.pressTravel = 0;

    this.setListeners();
  }

  public get dragX(): number {
    return this.dragXValue;
  }

  public get dragY(): number {
    return this.dragYValue;
  }

  public get wheel(): number {
    return this.wheelValue;
  }

  public get isLocked(): boolean {
    return document.pointerLockElement === this.element;
  }

  public isHeld(button: PointerButton): boolean {
    return (this.buttons & Pointer.BUTTON_BITS[button]) !== 0;
  }

  public wasClicked(button: PointerButton): boolean {
    return (this.clicked & Pointer.BUTTON_BITS[button]) !== 0;
  }

  public wasPressed(button: PointerButton): boolean {
    return (this.pressed & Pointer.BUTTON_BITS[button]) !== 0;
  }

  public lock(): void {
    if (this.isLocked) return;
    Promise.resolve(this.element.requestPointerLock()).catch(() => undefined);
  }

  public unlock(): void {
    if (this.isLocked) document.exitPointerLock();
  }

  public clear(): void {
    this.dragXValue = this.dragYValue = this.wheelValue = 0;
    this.clicked = 0;
    this.pressed = 0;
  }

  public destroy(): void {
    this.element.removeEventListener('pointerdown', this.handleDown);
    this.element.removeEventListener('pointermove', this.handleMove);
    this.element.removeEventListener('pointerup', this.handleUp);
    this.element.removeEventListener('pointercancel', this.release);
    this.element.removeEventListener('wheel', this.handleWheel);
    this.element.removeEventListener('contextmenu', this.preventDefault);
    window.removeEventListener('blur', this.release);
  }

  private setListeners(): void {
    this.element.addEventListener('pointerdown', this.handleDown);
    this.element.addEventListener('pointermove', this.handleMove);
    this.element.addEventListener('pointerup', this.handleUp);
    this.element.addEventListener('pointercancel', this.release);
    this.element.addEventListener('wheel', this.handleWheel, {
      passive: false,
    });
    this.element.addEventListener('contextmenu', this.preventDefault);
    window.addEventListener('blur', this.release);
  }

  private readonly handleDown = (event: PointerEvent): void => {
    if (!event.isPrimary) return;

    if (!this.isLocked) this.element.setPointerCapture(event.pointerId);
    this.pressed |= event.buttons & ~this.buttons;
    this.buttons = event.buttons;
    this.pressTravel = 0;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly handleMove = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    this.pressed |= event.buttons & ~this.buttons;
    if (this.isLocked) {
      this.buttons = event.buttons;
      this.dragXValue += event.movementX;
      this.dragYValue += event.movementY;
      return;
    }
    if (this.buttons === 0) return;

    this.buttons = event.buttons;
    this.dragXValue += event.clientX - this.lastX;
    this.dragYValue += event.clientY - this.lastY;
    this.pressTravel += Math.hypot(
      event.clientX - this.lastX,
      event.clientY - this.lastY,
    );
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly handleUp = (event: PointerEvent): void => {
    if (!event.isPrimary) return;
    if (
      event.pointerType !== 'touch' &&
      this.pressTravel <= Pointer.CLICK_SLOP
    ) {
      this.clicked |= this.buttons & ~event.buttons;
    }
    this.buttons = event.buttons;
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    event.preventDefault();
    const scale =
      (Pointer.WHEEL_MODE_SCALE[event.deltaMode] ?? 1) *
      (event.ctrlKey ? Pointer.PINCH_SCALE : 1);
    this.wheelValue += event.deltaY * scale;
  };

  private readonly preventDefault = (event: Event): void => {
    event.preventDefault();
  };

  private readonly release = (): void => {
    this.buttons = 0;
    this.clear();
  };
}
