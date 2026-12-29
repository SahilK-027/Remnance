import type * as THREE from 'three';
import type { MountGuardConfig, MountGuardSetup } from '../../../Types/mount';
import type { FoeHolder, PetFoe } from '../../../Types/petDefence';
import type Player from '../../Entities/Player/Player';
import type PulledFoe from '../PetDefence/PulledFoe';

export default class MountGuard {
  private readonly config: MountGuardConfig;
  private readonly player: Player;
  private readonly position: THREE.Vector3;
  private readonly pulled: PulledFoe;
  private readonly holder: FoeHolder;
  private chosen: PetFoe | null;
  private rest: number;
  private chaseTime: number; // after this enemy without a blow
  private wasAttacking: boolean;

  public constructor(setup: MountGuardSetup) {
    this.config = setup.config;
    this.player = setup.player;
    this.position = setup.position;
    this.pulled = setup.pulled;
    this.holder = setup.holder;
    this.chosen = null;
    this.rest = 0;
    this.chaseTime = 0;
    this.wasAttacking = false;
  }

  public get foe(): PetFoe | null {
    return this.chosen;
  }

  public get held(): PetFoe | null {
    return this.pulled.current;
  }

  public get isBusy(): boolean {
    return this.chosen !== null || this.held !== null;
  }

  public get runFrom(): number {
    return this.config.runFrom;
  }

  public noteHit(blow: number): void {
    const hit = this.pulled.hitBy(blow);
    const foe =
      hit.find((one) => one === this.chosen) ??
      hit.find((one) => !this.pulled.isHers(one));
    if (foe) this.pulled.pull(this.holder, foe);
  }

  public stop(): void {
    this.chosen = null;
    this.rest = 0;
    this.chaseTime = 0;
    this.wasAttacking = false;
  }

  public update(delta: number, isAttacking: boolean): void {
    this.rest = Math.max(0, this.rest - delta);
    if (this.wasAttacking && !isAttacking) this.takeRest();
    this.wasAttacking = isAttacking;
    if (isAttacking || this.rest > 0) return;
    const last = this.chosen;
    this.chosen = this.choose();
    this.chaseTime =
      this.chosen && this.chosen === last ? this.chaseTime + delta : 0;
    if (this.chosen) this.pulled.pull(this.holder, this.chosen);
    if (this.chaseTime >= this.config.patience) this.takeRest();
  }

  private takeRest(): void {
    this.chosen = null;
    this.rest = this.config.rest;
  }

  private choose(): PetFoe | null {
    const { held } = this;
    if (held) return this.rank(held) < Infinity ? held : null;
    let best: PetFoe | null = null;
    let least = Infinity;
    this.pulled.forEachFoe((foe) => {
      if (this.pulled.isHers(foe)) return;
      const rank = this.rank(foe);
      if (rank >= least) return;
      least = rank;
      best = foe;
    });
    return best;
  }

  private rank(foe: PetFoe): number {
    const { nearHer, nearHim, keep, leash } = this.config;
    const { x, z } = this.player.position;
    const toHer = Math.hypot(foe.x - x, foe.z - z);
    const toHim = Math.hypot(foe.x - this.position.x, foe.z - this.position.z);
    const extra = foe === this.chosen ? keep : 0;
    const isNear = toHer < nearHer + extra || toHim < nearHim + extra;
    if (!isNear || toHer > leash) return Infinity;
    return Math.min(toHer, toHim) - extra;
  }
}
