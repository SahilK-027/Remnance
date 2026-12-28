import * as THREE from 'three';
import { REMEMBERED_PATH } from '../../Config/rememberedPath';
import type Player from '../Entities/Player/Player';
import PathTrial from '../World/Shrines/RememberedPath/PathTrial';
import type ShrineHall from '../World/Shrines/ShrineHall';
import WindTrial from '../World/Shrines/WindTrial/WindTrial';

export default class ShrineTester {
  private static readonly SHOT_EVERY = 0.25; // between the missed arrows
  private static readonly KNOCK_OUT = 1000; // hearts, more than any food can add

  private readonly player: Player;
  private readonly hall: () => ShrineHall | null;
  private readonly spot: THREE.Vector3;
  private readonly entry: THREE.Vector3;
  private losing: ShrineHall | null; // the hall whose trial is being lost
  private shotLeft: number;

  public constructor(player: Player, hall: () => ShrineHall | null) {
    this.player = player;
    this.hall = hall;
    this.spot = new THREE.Vector3();
    this.entry = new THREE.Vector3();
    this.losing = null;
    this.shotLeft = 0;
  }

  public get status(): string {
    const hall = this.hall();
    if (!hall) return 'Outside';
    if (this.losing) return 'Losing the trial';
    const percent = Math.round((hall.trial?.progress ?? 0) * 100);
    return `Trial ${String(percent)}%, reward ${hall.reward.state}`;
  }

  public win(): void {
    this.losing = null;
    this.hall()?.trial?.solve();
  }

  public lose(): void {
    const hall = this.hall();
    const trial = hall?.trial;
    if (trial instanceof PathTrial || trial instanceof WindTrial) {
      if (trial.isSolved) return;
      if (trial instanceof WindTrial && !trial.isDrifting) trial.start();
      this.losing = hall;
      return;
    }
    if (trial) this.knockOut();
  }

  public knockOut(): void {
    this.player.hurt(ShrineTester.KNOCK_OUT);
  }

  public goToReward(): void {
    this.goTo('prop_reward_sanctum', 3, 1);
  }

  public goToExit(): void {
    this.goTo('exit_door', 1.2, 0.3);
  }

  public update(delta: number): void {
    if (!this.losing) return;
    const trial = this.losing === this.hall() ? this.losing.trial : null;
    if (trial instanceof PathTrial) this.stepWrong(trial);
    else if (trial instanceof WindTrial) this.missShot(trial, delta);
    else this.losing = null;
  }

  private stepWrong(trial: PathTrial): void {
    if (trial.hud.timer) return;
    const { cols, rows } = REMEMBERED_PATH.grid;
    for (let col = 0; col < cols && !trial.hud.ladder; col++)
      trial.tileEvents.emit('step', { col, row: 0 });
    trial.tileEvents.emit('step', { col: 0, row: rows - 1 });
    this.losing = null;
  }

  private missShot(trial: WindTrial, delta: number): void {
    if (!trial.isDrifting) {
      this.losing = null;
      return;
    }
    this.shotLeft -= delta;
    if (this.shotLeft > 0) return;
    this.shotLeft = ShrineTester.SHOT_EVERY;
    trial.fired();
    trial.missed();
  }

  private goTo(marker: string, gap: number, lift: number): void {
    const hall = this.hall();
    if (!hall) return;
    hall.marker(marker, this.spot);
    hall.marker('entry', this.entry);
    const x = this.entry.x - this.spot.x;
    const z = this.entry.z - this.spot.z;
    const length = Math.hypot(x, z) || 1;
    this.spot.x += (x / length) * gap;
    this.spot.y += lift;
    this.spot.z += (z / length) * gap;
    this.player.teleport(this.spot, Math.atan2(-x, -z));
  }
}
