export default class Spring {
  private static readonly RATE = 240; // how finely it is stepped, keeps a stiff spring steady at any frame rate

  private readonly stiffness: number;
  private readonly damping: number;
  private speed: number;

  public value: number;

  public constructor(stiffness: number, damping: number, value = 0) {
    this.stiffness = stiffness;
    this.damping = damping;
    this.speed = 0;
    this.value = value;
  }

  public update(target: number, delta: number): number {
    const steps = Math.max(1, Math.ceil(delta * Spring.RATE));
    const step = delta / steps;
    for (let i = 0; i < steps; i++) {
      const pull = this.stiffness * (target - this.value);
      this.speed += (pull - this.damping * this.speed) * step;
      this.value += this.speed * step;
    }
    return this.value;
  }
}
