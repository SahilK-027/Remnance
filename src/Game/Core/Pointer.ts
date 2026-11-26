import type { PointerButton } from '../../Types/input';

export default class Pointer {
  private static readonly BUTTON_BITS = { left: 1, right: 2, middle: 4 }; // bits of PointerEvent.buttons
  private static readonly WHEEL_MODE_SCALE = [1, 16, 100]; // px per deltaMode unit: pixel, line, page
  private static readonly PINCH_SCALE = 10; // trackpad pinch arrives as ctrl+wheel with small deltas

  private readonly element: HTMLElement;
  private buttons: number; // buttons held now, as bits
  private lastX: number; // px
  private lastY: number; // px
  private dragXValue: number; // px dragged since the last drawn frame
  private dragYValue: number; // px dragged since the last drawn frame
  private wheelValue: number; // px scrolled since the last drawn frame

  public constructor(element: HTMLElement) {
    this.element = element;
    this.buttons = 0;
    this.lastX = 0;
    this.lastY = 0;
    this.dragXValue = 0;
    this.dragYValue = 0;
    this.wheelValue = 0;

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

  public isHeld(button: PointerButton): boolean {
    return (this.buttons & Pointer.BUTTON_BITS[button]) !== 0;
  }

  public clear(): void {
    this.dragXValue = this.dragYValue = this.wheelValue = 0;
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

    this.element.setPointerCapture(event.pointerId);
    this.buttons = event.buttons;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly handleMove = (event: PointerEvent): void => {
    if (!event.isPrimary || this.buttons === 0) return;

    this.buttons = event.buttons;
    this.dragXValue += event.clientX - this.lastX;
    this.dragYValue += event.clientY - this.lastY;
    this.lastX = event.clientX;
    this.lastY = event.clientY;
  };

  private readonly handleUp = (event: PointerEvent): void => {
    if (event.isPrimary) this.buttons = event.buttons;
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
