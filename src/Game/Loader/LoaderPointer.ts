export default class LoaderPointer {
  private static readonly AWAY = -9999; // px, before the first move no letter is near

  private targetX: number; // -0.5 to 0.5 of the screen
  private targetY: number;

  public x: number; // px from the screen centre, y up
  public y: number;
  public easedX: number; // follows targetX
  public easedY: number;

  public constructor() {
    this.targetX = 0;
    this.targetY = 0;
    this.x = LoaderPointer.AWAY;
    this.y = LoaderPointer.AWAY;
    this.easedX = 0;
    this.easedY = 0;
    window.addEventListener('pointermove', this.onMove);
  }

  public update(follow: number): void {
    this.easedX += (this.targetX - this.easedX) * follow;
    this.easedY += (this.targetY - this.easedY) * follow;
  }

  public destroy(): void {
    window.removeEventListener('pointermove', this.onMove);
  }

  private readonly onMove = (event: PointerEvent): void => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.x = event.clientX - width / 2;
    this.y = height / 2 - event.clientY;
    this.targetX = event.clientX / width - 0.5;
    this.targetY = event.clientY / height - 0.5;
  };
}
