import type RAPIER from '@dimforge/rapier3d-compat';
import { PLAYER } from '../../../Config/player';

export default class PlayerKnockback {
  private readonly shove: { x: number; z: number }; // m/s at full strength
  private readonly added: { x: number; z: number }; // m/s added on the last step
  private readonly velocity: { x: number; y: number; z: number };
  private timeLeft: number; // s
  private lift: number; // m/s up on the first step only

  public constructor() {
    this.shove = { x: 0, z: 0 };
    this.added = { x: 0, z: 0 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.timeLeft = 0;
    this.lift = 0;
  }

  public start(awayX: number, awayZ: number): void {
    const { speed, time, up } = PLAYER.hitKnockback;
    const length = Math.hypot(awayX, awayZ) || 1;
    this.shove.x = (awayX / length) * speed;
    this.shove.z = (awayZ / length) * speed;
    this.timeLeft = time;
    this.lift = up;
  }

  public stop(): void {
    this.timeLeft = 0;
  }

  public strip(body: RAPIER.RigidBody): void {
    const added = this.added;
    const length = Math.hypot(added.x, added.z);
    if (length === 0) return;
    const alongX = added.x / length;
    const alongZ = added.z / length;
    const current = body.linvel();
    const take = Math.min(
      length,
      Math.max(0, current.x * alongX + current.z * alongZ),
    );
    this.velocity.x = current.x - alongX * take;
    this.velocity.y = current.y;
    this.velocity.z = current.z - alongZ * take;
    body.setLinvel(this.velocity, true);
    added.x = 0;
    added.z = 0;
  }

  public apply(body: RAPIER.RigidBody, fixedDelta: number): void {
    if (this.timeLeft <= 0) return;
    const share = this.timeLeft / PLAYER.hitKnockback.time;
    const current = body.linvel();
    this.added.x = this.shove.x * share;
    this.added.z = this.shove.z * share;
    this.velocity.x = current.x + this.added.x;
    this.velocity.y =
      this.lift > 0 ? Math.max(current.y, this.lift) : current.y;
    this.velocity.z = current.z + this.added.z;
    this.lift = 0;
    body.setLinvel(this.velocity, true);
    this.timeLeft -= fixedDelta;
  }
}
