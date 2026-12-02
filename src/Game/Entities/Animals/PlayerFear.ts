import type * as THREE from 'three';
import { PLAYER } from '../../../Config/player';
import type { FearRadius } from '../../../Types/animals';

export default class PlayerFear {
  private static readonly MAX_SPEED = 30; // m/s, caps teleports and respawns
  private static readonly SMOOTHING = 4; // per s

  private lastX: number;
  private lastZ: number;
  private hasLast: boolean;
  private speed: number; // m/s over the ground, smoothed

  public constructor() {
    this.lastX = 0;
    this.lastZ = 0;
    this.hasLast = false;
    this.speed = 0;
  }

  public get level(): number {
    const walk = PLAYER.walkSpeed;
    if (this.speed <= walk) return this.speed / walk;
    return 1 + Math.min(1, (this.speed - walk) / walk);
  }

  public radius(fear: FearRadius): number {
    const level = this.level;
    if (level <= 1) return fear.still + (fear.walk - fear.still) * level;
    return fear.walk + (fear.sprint - fear.walk) * (level - 1);
  }

  public update(delta: number, position: THREE.Vector3): void {
    if (this.hasLast && delta > 0) {
      const moved = Math.hypot(
        position.x - this.lastX,
        position.z - this.lastZ,
      );
      const speed = Math.min(PlayerFear.MAX_SPEED, moved / delta);
      this.speed +=
        (speed - this.speed) * Math.min(1, delta * PlayerFear.SMOOTHING);
    }
    this.lastX = position.x;
    this.lastZ = position.z;
    this.hasLast = true;
  }
}
