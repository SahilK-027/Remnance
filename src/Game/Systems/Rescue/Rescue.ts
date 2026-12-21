import * as THREE from 'three';
import { RESCUE } from '../../../Config/rescue';
import type {
  RescuePhase,
  RescueSetup,
  RescueSpot,
} from '../../../Types/rescue';
import type Player from '../../Entities/Player/Player';

export default class Rescue {
  private readonly player: Player;
  private readonly setup: RescueSetup;
  private readonly spots: RescueSpot[]; // safe ground Inyo stood on, oldest first
  private readonly fallback: RescueSpot; // where play began, used when no spot is far enough
  private readonly lastPosition: THREE.Vector3;
  private target: RescueSpot | null;
  private sampleTimer: number; // s until the next safe-spot sample
  private phase: RescuePhase;
  private phaseTime: number; // s into the current phase
  private stuckTime: number; // s pushing without moving
  private tipTimer: number; // s until the stuck tip may show again

  public constructor(player: Player, setup: RescueSetup) {
    this.player = player;
    this.setup = setup;
    this.spots = [];
    this.fallback = { feet: player.position.clone(), yaw: player.facing };
    this.lastPosition = player.position.clone();
    this.target = null;
    this.sampleTimer = 0;
    this.phase = 'idle';
    this.phaseTime = 0;
    this.stuckTime = 0;
    this.tipTimer = 0;
  }

  public get isBusy(): boolean {
    return this.phase !== 'idle';
  }

  public start(): void {
    if (this.phase !== 'idle') return;
    this.target = this.pickSpot();
    this.player.isControlLocked = true;
    this.player.dissolve.setColor(RESCUE.color);
    this.phase = 'sinking';
    this.phaseTime = 0;
    this.stuckTime = 0;
  }

  public update(delta: number): boolean {
    if (this.phase !== 'idle') return this.advance(delta);
    this.sample(delta);
    this.watchStuck(delta);
    return false;
  }

  public destroy(): void {
    if (this.phase === 'idle') return;
    this.player.dissolve.amount = 0;
    this.player.isControlLocked = false;
    this.phase = 'idle';
  }

  private sample(delta: number): void {
    this.sampleTimer -= delta;
    if (this.sampleTimer > 0) return;
    this.sampleTimer = RESCUE.sampleTime;
    const player = this.player;
    const feet = player.position;
    if (
      !player.isGrounded ||
      player.isSwimming ||
      player.isCarried ||
      player.isGliding ||
      player.isDowned ||
      player.terrainClearance > RESCUE.terrainSlack ||
      !this.setup.isOpen(feet.x, feet.z)
    ) {
      return;
    }
    const last = this.spots.at(-1);
    if (last && last.feet.distanceTo(feet) < RESCUE.spotGap) return;
    this.spots.push({ feet: feet.clone(), yaw: player.facing });
    if (this.spots.length > RESCUE.spotCount) this.spots.shift();
  }

  private watchStuck(delta: number): void {
    const player = this.player;
    const feet = player.position;
    const speed =
      Math.hypot(feet.x - this.lastPosition.x, feet.z - this.lastPosition.z) /
      Math.max(delta, 1e-4);
    this.lastPosition.copy(feet);
    this.tipTimer = Math.max(0, this.tipTimer - delta);
    const isPushing =
      player.isMoving && !player.isControlLocked && !player.isCarried;
    this.stuckTime =
      isPushing && speed < RESCUE.stuckSpeed ? this.stuckTime + delta : 0;
    if (this.stuckTime < RESCUE.stuckTime || this.tipTimer > 0) return;
    this.stuckTime = 0;
    this.tipTimer = RESCUE.tipRepeat;
    this.setup.onTip();
  }

  private pickSpot(): RescueSpot {
    const feet = this.player.position;
    for (let i = this.spots.length - 1; i >= 0; i--) {
      const spot = this.spots[i];
      if (spot && spot.feet.distanceTo(feet) >= RESCUE.minJump) return spot;
    }
    return this.fallback;
  }

  private advance(delta: number): boolean {
    const player = this.player;
    this.phaseTime += delta;
    if (this.phase === 'sinking') {
      player.dissolve.amount = Math.min(this.phaseTime / RESCUE.sinkTime, 1);
      if (this.phaseTime < RESCUE.sinkTime) return false;
      const target = this.target ?? this.fallback;
      player.teleport(target.feet, target.yaw);
      this.lastPosition.copy(target.feet);
      this.phase = 'rising';
      this.phaseTime = 0;
      return true;
    }
    player.dissolve.amount = Math.max(1 - this.phaseTime / RESCUE.riseTime, 0);
    if (this.phaseTime >= RESCUE.riseTime) {
      player.isControlLocked = false;
      this.phase = 'idle';
    }
    return false;
  }
}
