import { SCARE } from '../../../Config/scare';

export default class Scare {
  private static readonly KEEP_AWAY = 1.6; // share of the radius animals run out to

  private timeLeft: number;

  public x: number;
  public z: number;
  public radius: number;

  public constructor() {
    this.timeLeft = 0;
    this.x = 0;
    this.z = 0;
    this.radius = 0;
  }

  public reaches(x: number, z: number): boolean {
    if (this.timeLeft <= 0) return false;
    const reach = this.radius * Scare.KEEP_AWAY;
    return (x - this.x) ** 2 + (z - this.z) ** 2 < reach * reach;
  }

  public start(x: number, z: number, radius: number): void {
    this.x = x;
    this.z = z;
    this.radius = radius;
    this.timeLeft = SCARE.time;
  }

  public update(delta: number): void {
    this.timeLeft = Math.max(0, this.timeLeft - delta);
  }
}
