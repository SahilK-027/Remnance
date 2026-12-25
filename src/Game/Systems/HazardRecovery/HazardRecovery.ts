import * as THREE from 'three';
import { HAZARD_RECOVERY } from '../../../Config/hazardRecovery';
import type {
  HazardRecoveryHost,
  HazardRecoveryPhase,
} from '../../../Types/hazardRecovery';
import type Player from '../../Entities/Player/Player';
import type PlayerBurn from '../../Entities/Player/PlayerBurn';

export default class HazardRecovery {
  private readonly player: Player;
  private readonly burn: PlayerBurn;
  private readonly held: THREE.Vector3; // where the lava caught Inyo
  private readonly heldPoint: THREE.Vector3;
  private readonly entry: THREE.Vector3;
  private entryYaw: number;
  private hasEntry: boolean;
  private phase: HazardRecoveryPhase;
  private phaseTime: number;

  public constructor(player: Player, burn: PlayerBurn) {
    this.player = player;
    this.burn = burn;
    this.held = new THREE.Vector3();
    this.heldPoint = new THREE.Vector3();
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
      player.dissolve.setColor(color);
      if (host.isMolten) {
        this.catchFire(isStanding && this.hasEntry);
        return false;
      }
      if (!isStanding || !this.hasEntry) return false;
      player.isControlLocked = true;
      this.enter('sinking');
    }
    return false;
  }

  public destroy(): void {
    if (this.phase === 'idle') return;
    this.burn.putOut();
    this.player.isCollapsing = false;
    this.player.dissolve.amount = 0;
    this.player.isControlLocked = false;
    this.phase = 'idle';
  }

  private catchFire(willRecover: boolean): void {
    this.held.copy(this.player.position);
    this.player.isControlLocked = true;
    this.player.isCollapsing = willRecover;
    this.burn.hold();
    this.enter(willRecover ? 'burning' : 'perishing');
  }

  private enter(phase: HazardRecoveryPhase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  private advance(delta: number): boolean {
    const { burnTime } = HAZARD_RECOVERY;
    const player = this.player;
    this.phaseTime += delta;
    switch (this.phase) {
      case 'idle':
        return false;
      case 'burning':
        this.holdInLava();
        if (this.phaseTime >= burnTime) this.enter('sinking');
        return false;
      case 'perishing':
        if (player.isCollapsed) this.holdInLava();
        else {
          this.burn.putOut();
          player.isControlLocked = false;
          this.enter('idle');
        }
        return false;
      case 'sinking':
        return this.sink();
      case 'rising':
        this.rise();
        return false;
    }
  }

  private holdInLava(): void {
    const { burnTime, burnSink } = HAZARD_RECOVERY;
    const share = Math.min(1, this.phaseTime / burnTime);
    this.heldPoint.copy(this.held);
    this.heldPoint.y -= burnSink * share * share;
    this.player.teleport(this.heldPoint);
  }

  private sink(): boolean {
    const { sinkTime } = HAZARD_RECOVERY;
    const player = this.player;
    if (player.isCollapsing) player.teleport(this.heldPoint);
    player.dissolve.amount = Math.min(this.phaseTime / sinkTime, 1);
    if (this.phaseTime < sinkTime) return false;
    this.burn.putOut();
    player.isCollapsing = false;
    player.teleport(this.entry, this.entryYaw);
    this.enter('rising');
    return true;
  }

  private rise(): void {
    const { riseTime } = HAZARD_RECOVERY;
    this.player.dissolve.amount = Math.max(1 - this.phaseTime / riseTime, 0);
    if (this.phaseTime < riseTime) return;
    this.player.isControlLocked = false;
    this.phase = 'idle';
  }
}
