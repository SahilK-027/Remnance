import * as THREE from 'three';
import { PET_DEFENCE } from '../../../Config/petDefence';
import type { BonkieQuarry } from '../../../Types/bonkies';
import type { FoeHolder, PetFoe } from '../../../Types/petDefence';
import type {
  FoeSpot,
  PetLure,
  WolfBlow,
  WolfHolder,
} from '../../../Types/wolves';
import Bonkie from '../../Entities/Bonkies/Bonkie';
import type Bonkies from '../../Entities/Bonkies/Bonkies';
import type WildWolves from '../../Entities/Wolves/WildWolves';

export default class PulledFoe implements PetLure {
  private readonly position: THREE.Vector3; // of the pet that holds it
  private readonly quarry: BonkieQuarry; // the pet, as a Bonkie sees it
  private wolves: WildWolves | null;
  private bonkies: Bonkies | null;
  private foe: PetFoe | null;
  private holder: FoeHolder | null;
  private kumaHold: WolfHolder | null;
  private health: number; // of the enemy a moment ago, only Inyo's blows take any
  private hers: PetFoe | null; // carries the red arrow, or did a moment ago
  private marked: PetFoe | null;
  private markTime: number; // the arrow has been on this one
  private sinceMark: number;

  public constructor() {
    this.position = new THREE.Vector3();
    this.quarry = this.createQuarry();
    this.wolves = null;
    this.bonkies = null;
    this.foe = null;
    this.holder = null;
    this.kumaHold = null;
    this.health = 0;
    this.hers = null;
    this.marked = null;
    this.markTime = 0;
    this.sinceMark = 0;
  }

  public get current(): PetFoe | null {
    return this.foe;
  }

  public get kuma(): WolfHolder | null {
    return this.kumaHold;
  }

  public setWolves(wolves: WildWolves): void {
    this.wolves = wolves;
    wolves.setLure(this);
  }

  public setBonkies(bonkies: Bonkies): void {
    this.bonkies = bonkies;
    bonkies.setLure(this);
  }

  public isPulled(foe: FoeSpot): boolean {
    return foe === this.foe;
  }

  public isHers(foe: FoeSpot): boolean {
    return foe === this.hers;
  }

  public isFighting(foe: PetFoe): boolean {
    if (foe instanceof Bonkie) return foe.isUp;
    return this.wolves?.isHunting(foe) ?? false;
  }

  public forEachFoe(visit: (foe: PetFoe) => void): void {
    this.wolves?.forEachHunting(visit);
    this.bonkies?.forEachStanding(visit);
  }

  public hitBy(blow: number): readonly PetFoe[] {
    return [
      ...(this.wolves?.hitBy(blow) ?? []),
      ...(this.bonkies?.hitBy(blow) ?? []),
    ];
  }

  public bite(bonkie: Bonkie, blow: WolfBlow): void {
    this.bonkies?.bite(bonkie, blow);
  }

  public pull(holder: FoeHolder, foe: PetFoe): void {
    if (this.foe || !holder.isAble) return;
    if (this.isHers(foe) || !this.isFighting(foe)) return;
    this.foe = foe;
    this.holder = holder;
    this.health = PulledFoe.healthOf(foe);
    this.track(holder, foe);
  }

  public swap(holder: FoeHolder, foe: PetFoe): void {
    if (this.foe === foe || this.isHers(foe)) return;
    this.release();
    this.pull(holder, foe);
  }

  public update(delta: number): void {
    this.watchMark(delta);
    const { foe, holder } = this;
    if (foe && holder) {
      this.track(holder, foe);
      if (this.isOver(holder, foe)) this.release();
      this.health = PulledFoe.healthOf(foe);
    }
    const held = this.foe instanceof Bonkie ? this.foe : null;
    this.bonkies?.hold(held, this.quarry);
  }

  private static healthOf(foe: PetFoe): number {
    return foe instanceof Bonkie ? foe.health : foe.hp;
  }

  private createQuarry(): BonkieQuarry {
    const takeBite = (): boolean =>
      this.holder?.isAble === true && this.holder.takeBite();
    const facing = (): number => this.holder?.yaw ?? 0;
    return {
      target: {
        position: this.position,
        get facing(): number {
          return facing();
        },
        isDowned: false,
        isInBoat: false,
        isGliding: false,
        isSwimming: false,
        takeHit: takeBite,
      },
      shield: () => this.holder?.shield ?? null,
    };
  }

  private isOver(holder: FoeHolder, foe: PetFoe): boolean {
    const { x, z } = this.position;
    const isHurt = PulledFoe.healthOf(foe) < this.health;
    return (
      isHurt ||
      !holder.isAble ||
      !this.isFighting(foe) ||
      this.isHers(foe) ||
      Math.hypot(foe.x - x, foe.z - z) > PET_DEFENCE.farthest
    );
  }

  private track(holder: FoeHolder, foe: PetFoe): void {
    holder.place(this.position);
    const { shield, yaw, speed } = holder;
    if (!shield || foe instanceof Bonkie) {
      this.kumaHold = null;
      return;
    }
    const { x, y, z } = this.position;
    this.kumaHold = {
      x,
      y,
      z,
      yaw,
      speed,
      shield,
      facingX: Math.sin(yaw),
      facingZ: Math.cos(yaw),
    };
  }

  private release(): void {
    this.foe = null;
    this.holder = null;
    this.kumaHold = null;
  }

  private findMarked(): PetFoe | null {
    const { wolves, bonkies } = this;
    const spot = wolves?.marked ?? bonkies?.marked ?? null;
    if (!spot) return null;
    return wolves?.find(spot) ?? bonkies?.find(spot) ?? null;
  }

  private watchMark(delta: number): void {
    const { settle, remember } = PET_DEFENCE;
    const marked = this.findMarked();
    this.markTime = marked === this.marked ? this.markTime + delta : 0;
    this.marked = marked;
    this.sinceMark = marked ? 0 : this.sinceMark + delta;
    const isPulled = marked !== null && marked === this.foe;
    if (marked && (!isPulled || this.markTime > settle)) this.hers = marked;
    const isGone = this.hers !== null && !this.isFighting(this.hers);
    if (isGone || this.sinceMark > remember) this.hers = null;
  }
}
