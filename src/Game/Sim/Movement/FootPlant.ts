export default class FootPlant {
  private static readonly LIFT_BANDS = 2; // bands above standing a paw must rise to count as a real swing

  private readonly count: number;
  private readonly previousZ: Float32Array; // m along the body last step
  private readonly armed: Uint8Array; // lifted clear since its last landing
  private hasPrevious: boolean;

  public constructor(count: number) {
    this.count = count;
    this.previousZ = new Float32Array(count);
    this.armed = new Uint8Array(count);
    this.hasPrevious = false;
  }

  public reset(): void {
    this.hasPrevious = false;
    this.armed.fill(0);
  }

  public update(
    delta: number,
    heights: Float32Array,
    along: Float32Array,
    band: number,
    minBackward: number,
    onPlant: (paw: number) => void,
  ): void {
    if (!this.hasPrevious) {
      for (let k = 0; k < this.count; k++) this.previousZ[k] = along[k] ?? 0;
      this.hasPrevious = true;
      return;
    }
    const inverse = 1 / delta;
    for (let k = 0; k < this.count; k++) {
      const z = along[k] ?? 0;
      const height = heights[k] ?? 0;
      const velocity = (z - (this.previousZ[k] ?? 0)) * inverse;
      this.previousZ[k] = z;
      if (height > band * FootPlant.LIFT_BANDS) this.armed[k] = 1;
      else if (this.armed[k] && velocity < -minBackward && height < band) {
        this.armed[k] = 0;
        onPlant(k);
      }
    }
  }
}
