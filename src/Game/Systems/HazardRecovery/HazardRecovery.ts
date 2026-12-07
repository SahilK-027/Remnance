import * as THREE from 'three';
import { HAZARD_RECOVERY } from '../../../Config/hazardRecovery';
import type {
  HazardRecoveryHost,
  HazardRecoveryPhase,
} from '../../../Types/hazardRecovery';
import type Player from '../../Entities/Player/Player';

export default class HazardRecovery {
  private readonly player: Player;
  private readonly entry: THREE.Vector3; // the hall's entry pad, where Inyo comes back
  private entryYaw: number;
  private hasEntry: boolean;
  private phase: HazardRecoveryPhase;
  private phaseTime: number; // s into the current phase

  public constructor(player: Player) {
    this.player = player;
    this.entry = new THREE.Vector3();
    this.entryYaw = 0;
    this.hasEntry = false;
    this.phase = 'idle';
    this.phaseTime = 0;
  }

  public get isBusy(): boolean {
    return this.phase !== 'idle';
  }

  public start(feet: THREE.Vector3, yaw: number): void {
    this.entry.copy(feet);
    this.entryYaw = yaw;
    this.hasEntry = true;
  }

  public update(
    delta: number,
    host: HazardRecoveryHost,
    color: number,
  ): boolean {
    const player = this.player;
    if (this.phase !== 'idle') return this.advance(delta);
    if (player.isDowned) return false;
    if (host.isInHazard(player.position)) {
      const isStanding = player.hurt(HAZARD_RECOVERY.damage);
      if (!isStanding || !this.hasEntry) return false;
      player.isControlLocked = true;
      player.dissolve.setColor(color);
      this.phase = 'sinking';
      this.phaseTime = 0;
    }
    return false;
  }

  public destroy(): void {
    if (this.phase === 'idle') return;
    this.player.dissolve.amount = 0;
    this.player.isControlLocked = false;
    this.phase = 'idle';
  }

  private advance(delta: number): boolean {
    const { sinkTime, riseTime } = HAZARD_RECOVERY;
    const player = this.player;
    this.phaseTime += delta;
    if (this.phase === 'sinking') {
      player.dissolve.amount = Math.min(this.phaseTime / sinkTime, 1);
      if (this.phaseTime < sinkTime) return false;
      player.teleport(this.entry, this.entryYaw);
      this.phase = 'rising';
      this.phaseTime = 0;
      return true;
    }
    player.dissolve.amount = Math.max(1 - this.phaseTime / riseTime, 0);
    if (this.phaseTime >= riseTime) {
      player.isControlLocked = false;
      this.phase = 'idle';
    }
    return false;
  }
}
