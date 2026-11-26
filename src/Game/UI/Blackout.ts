export default class Blackout {
  private readonly element: HTMLDivElement;
  private darkness: number;

  public constructor() {
    this.element = document.createElement('div');
    this.element.id = 'blackout';
    document.body.appendChild(this.element);
    this.darkness = 0;
  }

  public update(darkness: number): void {
    if (darkness === this.darkness) return;
    this.darkness = darkness;
    this.element.style.opacity = String(darkness);
  }

  public destroy(): void {
    this.element.remove();
  }
}
